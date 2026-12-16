import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  countMyRoundPicks,
  findCurrentRound,
  findFirstDrawJoin,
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

  const sealed = (matchId: string, ciphertext = 'sealed') => ({
    matchId,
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
          prizeNote: null,
          seasonId: pool.seasonId,
          roundLabel: 'Matchweek',
          competitionSlug: expect.any(String) as string,
          pickStyle: 'home_away',
          pointsPerCorrectPick: 1,
          missedPickPoints: 0,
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
        now: friday,
      });

      expect(result).toMatchObject({ status: 'saved', saved: 2 });
      const held = result.status === 'saved' ? [...result.heldMatchIds].sort() : [];
      expect(held).toEqual([early.id, late.id].sort());
      const mine = await listMyRoundPicks(connection.db, user.id, round.id);
      expect(mine.map((p) => p.side)).toEqual([null, null]);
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
          now: friday,
        });

      expect(await save(early.id)).toEqual({
        status: 'saved',
        saved: 1,
        heldMatchIds: [early.id],
      });
      // The postponed match can't be picked, so it isn't listed.
      const second = await save(late.id);
      const held = second.status === 'saved' ? [...second.heldMatchIds].sort() : [];
      expect(held).toEqual([early.id, late.id].sort());
    });

    it('replaces picks when the player changes their mind', async () => {
      const { round, user, early } = await setUp();
      const save = (ciphertext: string) =>
        saveSealedPicks(connection.db, {
          userId: user.id,
          roundId: round.id,
          picks: [sealed(early.id, ciphertext)],
          now: friday,
        });

      await save('first');
      await save('second');

      const stored = await connection.db.select().from(picks).where(eq(picks.matchId, early.id));
      expect(stored.map((p) => p.ciphertext)).toEqual(['second']);
    });

    it('locks every match at the round’s first kickoff, even ones that start later', async () => {
      const { round, user, late } = await setUp();

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(late.id)],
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
        now: new Date(saturday.getTime() + 60_000),
      });

      expect(result).toEqual({ status: 'locked' });
      const current = await findCurrentRound(connection.db, round.seasonId, friday);
      expect(current?.window).toEqual({ state: 'locked', deadline: saturday });
    });

    it('refuses a match from another round, all or nothing', async () => {
      const { round, user, early } = await setUp();
      const elsewhere = await setUp();

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id), sealed(elsewhere.early.id)],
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
        revealedAt: friday,
      });

      const result = await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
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
          now: friday,
        }),
      ).toEqual({ status: 'saved', saved: 0, heldMatchIds: [] });
    });

    it('saves one pick that counts in every pool of the season (#445)', async () => {
      const { round, user, membership, early } = await setUp();
      const other = await make.pool(round.seasonId, user.id);
      const second = await make.membership({ poolId: other.id, userId: user.id });

      await saveSealedPicks(connection.db, {
        userId: user.id,
        roundId: round.id,
        picks: [sealed(early.id)],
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
        now: friday,
      });

      expect(result).toMatchObject({ status: 'invalid' });
    });
  });

  describe('findFirstDrawJoin', () => {
    it('is null while the player is only in home-or-away pools', async () => {
      const { round, user } = await setUp();
      expect(await findFirstDrawJoin(connection.db, user.id, round.seasonId)).toBeNull();
    });

    it('gives when the player joined their first home-draw-away pool of the season', async () => {
      const { round, user } = await setUp();
      const joinedAt = new Date('2026-12-10T09:00:00Z');
      for (const at of [new Date('2026-12-11T09:00:00Z'), joinedAt]) {
        const pool = await make.pool(round.seasonId, user.id);
        await connection.db
          .update(poolRules)
          .set({ pickStyle: 'home_draw_away' })
          .where(eq(poolRules.poolId, pool.id));
        await make.membership({ poolId: pool.id, userId: user.id, joinedAt: at });
      }

      expect(await findFirstDrawJoin(connection.db, user.id, round.seasonId)).toEqual(joinedAt);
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
        now: friday,
      });
      await saveSealedPicks(connection.db, {
        userId: second.user.id,
        roundId: second.round.id,
        picks: [sealed(extra.id)],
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

    it('asks nothing for no pools', async () => {
      expect(await countMyRoundPicks(connection.db, [])).toEqual(new Map());
    });
  });
});
