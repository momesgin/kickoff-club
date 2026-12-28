import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  clearSealedPicks,
  countMyRoundPicks,
  findCurrentRound,
  findFirstJoined,
  listMyRoundPicks,
  listPlayerPools,
  saveSealedPicks,
} from './my-picks.ts';

import type { DatabaseConnection } from '../database.ts';

const saturday = new Date('2026-12-12T12:30:00Z');
const sunday = new Date('2026-12-13T14:00:00Z');
const friday = new Date('2026-12-11T10:00:00Z');

describe('my picks queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round(15);
    const user = await make.user('Mo');
    const pool = await make.pool(round.seasonId, user.id);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    const early = await make.match({ roundId: round.id, kickoffAt: saturday });
    const late = await make.match({ roundId: round.id, kickoffAt: sunday });
    return { round, user, pool, membership, early, late };
  };

  const sealed = (matchId: string, ciphertext = 'sealed', part: 'tap' | 'score' = 'tap') => ({
    matchId,
    part,
    ciphertext,
    drandRound: 5_000_000,
  });

  describe('listPlayerPools', () => {
    it('lists the active pools with their round label and pick style', async () => {
      const { user, pool, membership } = await setUp();

      expect(await listPlayerPools(connection.db, user.id)).toEqual([
        {
          membershipId: membership.id,
          role: 'player',
          poolId: pool.id,
          poolName: pool.name,
          poolKind: 'private',
          visibility: 'private',
          prizeNote: null,
          seasonId: pool.seasonId,
          roundLabel: 'Matchweek',
          competitionSlug: expect.any(String) as string,
          pickStyle: 'home_away',
          pointsPerCorrectPick: 1,
          missedPickPoints: 0,
          startsFromRound: null,
          logoVersion: null,
        },
      ]);
    });

    it('leaves out pools the person has left or not yet joined', async () => {
      const { user, membership } = await setUp();
      await connection.db
        .update(memberships)
        .set({ status: 'left' })
        .where(eq(memberships.id, membership.id));

      expect(await listPlayerPools(connection.db, user.id)).toEqual([]);
    });
  });

  describe('findFirstJoined', () => {
    it('gives the earliest join in the season, leagues since left included', async () => {
      const round = await make.round();
      const other = await make.round();
      const user = await make.user();
      const join = async (seasonId: string, joinedAt: Date | null, status: 'active' | 'left') => {
        const pool = await make.pool(seasonId, user.id);
        await make.membership({ poolId: pool.id, userId: user.id, joinedAt, status });
      };
      await join(round.seasonId, sunday, 'active');
      await join(round.seasonId, saturday, 'left');
      await join(round.seasonId, null, 'active');
      await join(other.seasonId, friday, 'active');

      expect(await findFirstJoined(connection.db, user.id, round.seasonId)).toEqual(saturday);
    });

    it('is null for a player in no league of the season', async () => {
      const round = await make.round();
      const user = await make.user();

      expect(await findFirstJoined(connection.db, user.id, round.seasonId)).toBeNull();
    });
  });

  describe('findCurrentRound', () => {
    const addRound = async (seasonId: string, number: number, kickoffAt: Date) => {
      const [round] = await connection.db.insert(rounds).values({ seasonId, number }).returning();
      if (!round) throw new Error('Insert returned no row');
      await make.match({ roundId: round.id, kickoffAt });
      return round;
    };

    it('picks the open round with the earliest deadline', async () => {
      const { round } = await setUp();
      await addRound(round.seasonId, 16, new Date('2026-12-19T12:30:00Z'));

      expect(await findCurrentRound(connection.db, round.seasonId, friday)).toEqual({
        id: round.id,
        number: 15,
        window: { state: 'open', deadline: saturday },
      });
    });

    it('moves on to the next open round once a round locks', async () => {
      const { round } = await setUp();
      await addRound(round.seasonId, 16, new Date('2026-12-19T12:30:00Z'));

      const current = await findCurrentRound(
        connection.db,
        round.seasonId,
        new Date('2026-12-13T09:00:00Z'),
      );

      expect(current?.number).toBe(16);
    });

    it('leaves out rounds before the one a league starts with (#653)', async () => {
      const { round } = await setUp();
      const sixteen = new Date('2026-12-19T12:30:00Z');
      await addRound(round.seasonId, 16, sixteen);

      expect(await findCurrentRound(connection.db, round.seasonId, friday, 16)).toMatchObject({
        number: 16,
        window: { state: 'open', deadline: sixteen },
      });
      expect(await findCurrentRound(connection.db, round.seasonId, friday, 17)).toBeNull();
    });

    it('shows the most recently locked round when none is open', async () => {
      const { round } = await setUp();

      const current = await findCurrentRound(
        connection.db,
        round.seasonId,
        new Date('2026-12-20T00:00:00Z'),
      );

      expect(current).toEqual({
        id: round.id,
        number: 15,
        window: { state: 'locked', deadline: saturday },
      });
    });

    it('is null for a season with no fixtures', async () => {
      const round = await make.round();
      expect(await findCurrentRound(connection.db, round.seasonId, friday)).toBeNull();
    });
  });

  describe('saveSealedPicks', () => {
    it('saves every pick before the deadline and lists them without sides', async () => {
      const { round, user, early, late } = await setUp();

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id), sealed(late.id)],
        deadline: saturday,
        now: friday,
      });

      expect(result).toMatchObject({ status: 'saved', saved: 2 });
      const held = result.status === 'saved' ? [...result.heldTapMatchIds].sort() : [];
      expect(held).toEqual([early.id, late.id].sort());
      const mine = await listMyRoundPicks(connection.db, user.id, round.id);
      expect(mine.map((p) => [p.side, p.hasTap, p.score, p.hasScore])).toEqual([
        [null, true, null, false],
        [null, true, null, false],
      ]);
      expect(mine.map((p) => p.matchId).sort()).toEqual([early.id, late.id].sort());
    });

    it('says which matches that can be picked have a pick', async () => {
      const { round, user, early, late } = await setUp();
      const postponed = await make.match({ roundId: round.id, kickoffAt: sunday });
      await connection.db
        .update(matches)
        .set({ status: 'postponed' })
        .where(eq(matches.id, postponed.id));
      const save = (matchId: string) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: [sealed(matchId)],
          deadline: saturday,
          now: friday,
        });

      expect(await save(early.id)).toEqual({
        status: 'saved',
        saved: 1,
        heldTapMatchIds: [early.id],
        heldScoreMatchIds: [],
      });
      // The postponed match can't be picked, so it isn't listed.
      const second = await save(late.id);
      const held = second.status === 'saved' ? [...second.heldTapMatchIds].sort() : [];
      expect(held).toEqual([early.id, late.id].sort());
    });

    it('replaces picks when the player changes their mind', async () => {
      const { round, user, early } = await setUp();
      const save = (ciphertext: string) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: [sealed(early.id, ciphertext)],
          deadline: saturday,
          now: friday,
        });

      await save('first');
      await save('second');

      const stored = await connection.db.select().from(picks).where(eq(picks.matchId, early.id));
      expect(stored.map((p) => p.sideCiphertext)).toEqual(['second']);
    });

    it('locks every match at the round’s first kickoff, even ones that start later', async () => {
      const { round, user, late } = await setUp();

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(late.id)],
        deadline: saturday,
        now: saturday,
      });

      expect(result).toEqual({ status: 'locked' });
    });

    it('stays locked once the reveal job has locked the round, even if the first match moves', async () => {
      const { round, user, early, late } = await setUp();
      await connection.db.update(rounds).set({ lockedAt: saturday }).where(eq(rounds.id, round.id));
      // The first match is postponed after the deadline: the next kickoff is Sunday.
      await connection.db
        .update(matches)
        .set({ status: 'postponed' })
        .where(eq(matches.id, early.id));

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(late.id)],
        deadline: saturday,
        now: new Date(saturday.getTime() + 60_000),
      });

      expect(result).toEqual({ status: 'locked' });
      const current = await findCurrentRound(connection.db, round.seasonId, friday);
      expect(current?.window).toEqual({ state: 'locked', deadline: saturday });
    });

    describe('the latest a round can close (#641)', () => {
      const closesBy = async (roundId: string) =>
        (await connection.db.select().from(rounds).where(eq(rounds.id, roundId)))[0]?.closesBy;

      const save = (
        { round, user }: Awaited<ReturnType<typeof setUp>>,
        matchId: string,
        deadline = saturday,
        now = friday,
      ) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: [sealed(matchId)],
          deadline,
          now,
        });

      const kickOff = (matchId: string, kickoffAt: Date) =>
        connection.db.update(matches).set({ kickoffAt }).where(eq(matches.id, matchId));

      it('is fixed by the first saved pick, so a postponed first match changes nothing', async () => {
        const league = await setUp();
        expect(await save(league, league.late.id)).toMatchObject({ status: 'saved' });
        expect(await closesBy(league.round.id)).toEqual(saturday);

        await connection.db
          .update(matches)
          .set({ status: 'postponed' })
          .where(eq(matches.id, league.early.id));

        const current = await findCurrentRound(connection.db, league.round.seasonId, friday);
        expect(current?.window).toEqual({ state: 'open', deadline: saturday });
        expect(await save(league, league.late.id, saturday, saturday)).toEqual({
          status: 'locked',
        });
        expect(
          await clearSealedPicks(connection.db, {
            userId: league.user.id,
            roundId: league.round.id,
            matchIds: [league.late.id],
            now: saturday,
          }),
        ).toEqual({ status: 'locked' });
      });

      it('changes nothing when the first match is moved later', async () => {
        const league = await setUp();
        await save(league, league.late.id);
        await kickOff(league.early.id, new Date('2026-12-14T20:00:00Z'));

        const current = await findCurrentRound(connection.db, league.round.seasonId, friday);
        expect(current?.window).toEqual({ state: 'open', deadline: saturday });
      });

      it('moves earlier with a pick sealed to an earlier deadline, never later', async () => {
        const league = await setUp();
        await save(league, league.late.id);
        const evening = new Date('2026-12-11T20:00:00Z');
        await kickOff(league.early.id, evening);

        expect(await save(league, league.late.id, evening)).toMatchObject({ status: 'saved' });
        expect(await closesBy(league.round.id)).toEqual(evening);
        await kickOff(league.early.id, saturday);
        await save(league, league.late.id, evening);
        expect(await closesBy(league.round.id)).toEqual(evening);
      });

      it('follows the fixtures while nothing is saved', async () => {
        const league = await setUp();
        // Refused and empty saves don't count.
        await save(league, (await setUp()).early.id);
        await saveSealedPicks(connection.db, {
          userId: league.user.id,
          roundId: league.round.id,
          picks: [],
          deadline: saturday,
          now: friday,
        });
        expect(await closesBy(league.round.id)).toBeNull();

        await connection.db
          .update(matches)
          .set({ status: 'postponed' })
          .where(eq(matches.id, league.early.id));
        const current = await findCurrentRound(connection.db, league.round.seasonId, friday);
        expect(current?.window).toEqual({ state: 'open', deadline: sunday });
      });

      it('refuses picks sealed to a deadline that has since moved earlier', async () => {
        const league = await setUp();
        await kickOff(league.early.id, new Date('2026-12-11T20:00:00Z'));

        expect(await save(league, league.late.id)).toMatchObject({ status: 'invalid' });
        expect(await closesBy(league.round.id)).toBeNull();
      });
    });

    it('refuses a match from another round, all or nothing', async () => {
      const { round, user, early } = await setUp();
      const elsewhere = await setUp();

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id), sealed(elsewhere.early.id)],
        deadline: saturday,
        now: friday,
      });

      expect(result).toMatchObject({ status: 'invalid' });
      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toEqual([]);
    });

    it('refuses a postponed match and a duplicate pick', async () => {
      const { round, user, early, late } = await setUp();
      await connection.db
        .update(matches)
        .set({ status: 'postponed' })
        .where(eq(matches.id, late.id));
      const save = (list: ReturnType<typeof sealed>[]) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: list,
          deadline: saturday,
          now: friday,
        });

      expect(await save([sealed(late.id)])).toMatchObject({ status: 'invalid' });
      expect(await save([sealed(early.id), sealed(early.id)])).toMatchObject({ status: 'invalid' });
    });

    it('refuses a membership that isn’t active', async () => {
      const { round, user, membership, early } = await setUp();
      await connection.db
        .update(memberships)
        .set({ status: 'pending' })
        .where(eq(memberships.id, membership.id));

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
        deadline: saturday,
        now: friday,
      });

      expect(result).toMatchObject({ status: 'invalid' });
    });

    it('never overwrites a revealed pick', async () => {
      const { round, user, early } = await setUp();
      await connection.db.insert(picks).values({
        userId: user.id,
        matchId: early.id,
        side: 'home',
        sideRevealedAt: friday,
      });

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
        deadline: saturday,
        now: friday,
      });

      expect(result).toEqual({ status: 'locked' });
    });

    it('accepts an empty submission without writing', async () => {
      const { round, user } = await setUp();
      expect(
        await saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: [],
          deadline: saturday,
          now: friday,
        }),
      ).toEqual({ status: 'saved', saved: 0, heldTapMatchIds: [], heldScoreMatchIds: [] });
    });

    it('saves one pick that counts in every pool of the season (#445)', async () => {
      const { round, user, membership, early } = await setUp();
      const other = await make.pool(round.seasonId, user.id);
      const second = await make.membership({ poolId: other.id, userId: user.id });

      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
        deadline: saturday,
        now: friday,
      });

      const counts = await countMyRoundPicks(connection.db, [
        { membershipId: membership.id, roundId: round.id },
        { membershipId: second.id, roundId: round.id },
      ]);
      expect(counts.get(`${membership.id}:${round.id}`)).toBe(1);
      expect(counts.get(`${second.id}:${round.id}`)).toBe(1);
      expect(
        await connection.db.select().from(picks).where(eq(picks.userId, user.id)),
      ).toHaveLength(1);
    });

    it('refuses a player whose only pools are in another season', async () => {
      const { round, early } = await setUp();
      const elsewhere = await make.round();
      const stranger = await make.user();
      const pool = await make.pool(elsewhere.seasonId, stranger.id);
      await make.membership({ poolId: pool.id, userId: stranger.id });

      const result = await saveSealedPicks(connection.db, {
        userId: stranger.id,
        roundId: round.id,
        picks: [sealed(early.id)],
        deadline: saturday,
        now: friday,
      });

      expect(result).toMatchObject({ status: 'invalid' });
    });
  });

  describe('the tap and the score (#467)', () => {
    it('saves them as separate parts: changing one never touches the other', async () => {
      const { round, user, early } = await setUp();
      const save = (list: ReturnType<typeof sealed>[]) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: list,
          deadline: saturday,
          now: friday,
        });

      await save([sealed(early.id, 'tap-1'), sealed(early.id, 'score-1', 'score')]);
      await save([sealed(early.id, 'tap-2')]);
      let [row] = await connection.db.select().from(picks).where(eq(picks.matchId, early.id));
      expect([row?.sideCiphertext, row?.scoreCiphertext]).toEqual(['tap-2', 'score-1']);

      const result = await save([sealed(early.id, 'score-2', 'score')]);
      [row] = await connection.db.select().from(picks).where(eq(picks.matchId, early.id));
      expect([row?.sideCiphertext, row?.scoreCiphertext]).toEqual(['tap-2', 'score-2']);
      expect(result).toMatchObject({ heldTapMatchIds: [early.id], heldScoreMatchIds: [early.id] });
    });

    it('saves a score alone, and lists it as held with no tap', async () => {
      const { round, user, early } = await setUp();
      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id, 'score', 'score')],
        deadline: saturday,
        now: friday,
      });

      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toMatchObject([
        { matchId: early.id, side: null, hasTap: false, score: null, hasScore: true },
      ]);
    });

    it('lists open parts once revealed', async () => {
      const { round, user, early } = await setUp();
      await connection.db.insert(picks).values({
        userId: user.id,
        matchId: early.id,
        side: 'away',
        sideRevealedAt: saturday,
        homeGoals: 2,
        awayGoals: 1,
        scoreRevealedAt: saturday,
      });

      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toMatchObject([
        { side: 'away', hasTap: true, score: { home: 2, away: 1 }, hasScore: true },
      ]);
    });

    it('accepts the same match once as a tap and once as a score, but not twice as one', async () => {
      const { round, user, early } = await setUp();
      const save = (list: ReturnType<typeof sealed>[]) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: list,
          deadline: saturday,
          now: friday,
        });

      expect(
        await save([sealed(early.id, 'a', 'score'), sealed(early.id, 'b', 'score')]),
      ).toMatchObject({ status: 'invalid' });
      expect(await save([sealed(early.id, 'a'), sealed(early.id, 'b', 'score')])).toMatchObject({
        status: 'saved',
        saved: 2,
      });
    });

    it('refuses a goal count the database can’t hold', async () => {
      const { user, early } = await setUp();
      await expect(
        connection.db.insert(picks).values({
          userId: user.id,
          matchId: early.id,
          homeGoals: 21,
          awayGoals: 0,
          scoreRevealedAt: saturday,
        }),
      ).rejects.toThrow();
      await expect(
        connection.db
          .insert(picks)
          .values({ userId: user.id, matchId: early.id, side: 'draw', sideRevealedAt: saturday }),
      ).rejects.toThrow();
    });
  });

  describe('clearSealedPicks (#484)', () => {
    it('removes the tap and the score of the matches named, and nothing else', async () => {
      const { round, user, early, late } = await setUp();
      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id), sealed(early.id, 's', 'score'), sealed(late.id)],
        deadline: saturday,
        now: friday,
      });

      const result = await clearSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        matchIds: [early.id],
        now: friday,
      });

      expect(result).toEqual({
        status: 'saved',
        saved: 1,
        heldTapMatchIds: [late.id],
        heldScoreMatchIds: [],
      });
      const mine = await listMyRoundPicks(connection.db, user.id, round.id);
      expect(mine.map((p) => p.matchId)).toEqual([late.id]);
    });

    it('only touches the player’s own picks', async () => {
      const { round, user, pool, early } = await setUp();
      const friend = await make.user('Neda');
      await make.membership({ poolId: pool.id, userId: friend.id });
      for (const userId of [user.id, friend.id]) {
        await saveSealedPicks(connection.db, {
          userId,
          roundId: round.id,
          picks: [sealed(early.id)],
          deadline: saturday,
          now: friday,
        });
      }

      await clearSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        matchIds: [early.id],
        now: friday,
      });

      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toEqual([]);
      expect(await listMyRoundPicks(connection.db, friend.id, round.id)).toHaveLength(1);
    });

    it('refuses once the deadline has passed, and keeps the pick', async () => {
      const { round, user, early } = await setUp();
      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
        deadline: saturday,
        now: friday,
      });

      const result = await clearSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        matchIds: [early.id],
        now: saturday,
      });

      expect(result).toEqual({ status: 'locked' });
      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toHaveLength(1);
    });

    it('refuses a revealed pick and a match that isn’t in the round', async () => {
      const { round, user, early } = await setUp();
      const otherRound = await make.round(16);
      const elsewhere = await make.match({ roundId: otherRound.id, kickoffAt: sunday });
      await connection.db.insert(picks).values({
        userId: user.id,
        matchId: early.id,
        side: 'home',
        sideRevealedAt: friday,
      });
      const clear = (matchId: string) =>
        clearSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          matchIds: [matchId],
          now: friday,
        });

      expect(await clear(early.id)).toEqual({ status: 'locked' });
      expect(await clear(elsewhere.id)).toMatchObject({ status: 'invalid' });
    });
  });

  describe('countMyRoundPicks', () => {
    it('counts the picks of each membership in its round, in one go', async () => {
      const first = await setUp();
      const second = await setUp();
      const extra = await make.match({ roundId: second.round.id, kickoffAt: sunday });
      await saveSealedPicks(connection.db, {
        userId: first.user.id,
        roundId: first.round.id,
        picks: [sealed(first.early.id), sealed(first.late.id)],
        deadline: saturday,
        now: friday,
      });
      await saveSealedPicks(connection.db, {
        userId: second.user.id,
        roundId: second.round.id,
        picks: [sealed(extra.id)],
        deadline: saturday,
        now: friday,
      });

      const counts = await countMyRoundPicks(connection.db, [
        { membershipId: first.membership.id, roundId: first.round.id },
        { membershipId: second.membership.id, roundId: second.round.id },
        // No picks there, so it is left out.
        { membershipId: first.membership.id, roundId: second.round.id },
      ]);

      expect(counts.get(`${first.membership.id}:${first.round.id}`)).toBe(2);
      expect(counts.get(`${second.membership.id}:${second.round.id}`)).toBe(1);
      expect(counts.get(`${first.membership.id}:${second.round.id}`)).toBeUndefined();
    });

    it('counts scores in a score league and taps in a home/away league', async () => {
      const { round, user, membership, early, late } = await setUp();
      const scorePool = await make.pool(round.seasonId, user.id, 'score');
      const inScore = await make.membership({ poolId: scorePool.id, userId: user.id });
      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id), sealed(late.id), sealed(late.id, 'score', 'score')],
        deadline: saturday,
        now: friday,
      });

      const counts = await countMyRoundPicks(connection.db, [
        { membershipId: membership.id, roundId: round.id },
        { membershipId: inScore.id, roundId: round.id },
      ]);
      expect(counts.get(`${membership.id}:${round.id}`)).toBe(2);
      expect(counts.get(`${inScore.id}:${round.id}`)).toBe(1);
    });

    it('asks nothing for no pools', async () => {
      expect(await countMyRoundPicks(connection.db, [])).toEqual(new Map());
    });
  });
});
