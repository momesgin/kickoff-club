import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  findMostCorrect,
  findRoundBoardRow,
  listRoundBoardRowsOf,
  findSeasonTableRow,
  listMemberStandings,
  listMyRoundStandings,
  listRoundBoardPage,
  listRoundLeaders,
  listRoundPickSplits,
  listRoundPicks,
  listRoundScoreCounts,
  listScoredRounds,
  listSeasonRounds,
  listSeasonTablePage,
  listStandingsOf,
} from './results.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);
const revealedAt = at('2026-08-22T14:00:00Z');

describe('results queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /**
   * A home/away pool with Ana, Ben (left the pool), Cai and an imported player; one round of two
   * matches.
   */
  const setUp = async () => {
    const round = await make.round(1);
    const ana = await make.user('Ana');
    const ben = await make.user('Ben');
    const cai = await make.user('Cai');
    const pool = await make.pool(round.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id, status: 'left' });
    const caiIn = await make.membership({ poolId: pool.id, userId: cai.id });
    const devIn = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const early = await make.match({
      roundId: round.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
    });
    const late = await make.match({ roundId: round.id, kickoffAt: at('2026-08-23T16:30:00Z') });
    return { round, pool, ana, ben, cai, anaIn, benIn, caiIn, devIn, early, late };
  };

  it('lists a season’s rounds in order with their matches', async () => {
    const { round, early, late } = await setUp();
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: round.seasonId, number: 2, lockedAt: at('2026-08-29T14:00:00Z') })
      .returning();
    if (!second) throw new Error('inserted');
    await make.match({ roundId: second.id, kickoffAt: at('2026-08-29T14:00:00Z') });
    // A round without matches has nothing to show.
    await connection.db.insert(rounds).values({ seasonId: round.seasonId, number: 3 });

    const list = await listSeasonRounds(connection.db, round.seasonId);

    expect(list).toEqual([
      {
        id: round.id,
        number: 1,
        lockedAt: null,
        closesBy: null,
        matches: [
          { kickoffAt: early.kickoffAt, status: 'finished' },
          { kickoffAt: late.kickoffAt, status: 'scheduled' },
        ],
      },
      {
        id: second.id,
        number: 2,
        lockedAt: at('2026-08-29T14:00:00Z'),
        closesBy: null,
        matches: [{ kickoffAt: at('2026-08-29T14:00:00Z'), status: 'scheduled' }],
      },
    ]);
  });

  it('counts revealed picks of active players only', async () => {
    const { round, pool, ana, ben, cai, early, late } = await setUp();
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: early.id, side: 'home', sideRevealedAt: revealedAt },
      { userId: cai.id, matchId: early.id, side: 'home', sideRevealedAt: revealedAt },
      { userId: ben.id, matchId: early.id, side: 'away', sideRevealedAt: revealedAt },
      { userId: ana.id, matchId: late.id, side: 'away', sideRevealedAt: revealedAt },
      // Still sealed: never counted.
      { userId: cai.id, matchId: late.id, sideCiphertext: 'sealed', sideDrandRound: 1 },
    ]);

    const splits = await listRoundPickSplits(connection.db, pool.id, round.id);

    expect(splits).toHaveLength(2);
    expect(splits).toEqual(
      expect.arrayContaining([
        { matchId: early.id, side: 'home', players: 2 },
        { matchId: late.id, side: 'away', players: 1 },
      ]),
    );
  });

  it('lists each active player’s revealed picks', async () => {
    const { round, pool, ana, ben, cai, anaIn, early, late } = await setUp();
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: early.id, side: 'home', sideRevealedAt: revealedAt },
      { userId: ben.id, matchId: early.id, side: 'away', sideRevealedAt: revealedAt },
      { userId: cai.id, matchId: late.id, sideCiphertext: 'sealed', sideDrandRound: 1 },
    ]);

    expect(await listRoundPicks(connection.db, pool.id, round.id)).toEqual([
      { membershipId: anaIn.id, matchId: early.id, side: 'home', score: null },
    ]);
  });

  it('reads the tap in a home/away league and the score in a score league (#467)', async () => {
    const { round, pool, ana, cai, anaIn, caiIn, early } = await setUp();
    const scorePool = await make.pool(round.seasonId, ana.id, 'score');
    const anaInScore = await make.membership({ poolId: scorePool.id, userId: ana.id });
    const caiInScore = await make.membership({ poolId: scorePool.id, userId: cai.id });
    const scored = { scoreRevealedAt: revealedAt };
    await connection.db.insert(picks).values([
      {
        userId: ana.id,
        matchId: early.id,
        side: 'home',
        sideRevealedAt: revealedAt,
        homeGoals: 1,
        awayGoals: 1,
        ...scored,
      },
      { userId: cai.id, matchId: early.id, side: 'away', sideRevealedAt: revealedAt },
    ]);

    expect(await listRoundPicks(connection.db, pool.id, round.id)).toEqual(
      expect.arrayContaining([
        { membershipId: anaIn.id, matchId: early.id, side: 'home', score: null },
        { membershipId: caiIn.id, matchId: early.id, side: 'away', score: null },
      ]),
    );
    // Cai only tapped, so the score league has no pick from them.
    expect(await listRoundPicks(connection.db, scorePool.id, round.id)).toEqual([
      { membershipId: anaInScore.id, matchId: early.id, side: 'draw', score: { home: 1, away: 1 } },
    ]);
    expect(await listRoundPickSplits(connection.db, scorePool.id, round.id)).toEqual([
      { matchId: early.id, side: 'draw', players: 1 },
    ]);
    expect(caiInScore.poolId).toBe(scorePool.id);
  });

  it('counts each revealed score per match in a score league, and none in a home/away league (#497)', async () => {
    const { round, pool, ana, ben, cai, early, late } = await setUp();
    const scorePool = await make.pool(round.seasonId, ana.id, 'score');
    await make.membership({ poolId: scorePool.id, userId: ana.id });
    await make.membership({ poolId: scorePool.id, userId: ben.id, status: 'left' });
    await make.membership({ poolId: scorePool.id, userId: cai.id });
    const scored = (homeGoals: number, awayGoals: number) => ({
      homeGoals,
      awayGoals,
      scoreRevealedAt: revealedAt,
    });
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: early.id, ...scored(2, 1) },
      { userId: cai.id, matchId: early.id, ...scored(2, 1) },
      // Ben left the league, so his score doesn't count.
      { userId: ben.id, matchId: early.id, ...scored(0, 0) },
      { userId: ana.id, matchId: late.id, ...scored(1, 1) },
      // Still sealed: no score to count yet.
      { userId: cai.id, matchId: late.id, scoreCiphertext: 'sealed', scoreDrandRound: 1 },
    ]);

    expect(await listRoundScoreCounts(connection.db, scorePool.id, round.id)).toEqual(
      expect.arrayContaining([
        { matchId: early.id, score: { home: 2, away: 1 }, players: 2 },
        { matchId: late.id, score: { home: 1, away: 1 }, players: 1 },
      ]),
    );
    expect(await listRoundScoreCounts(connection.db, scorePool.id, round.id)).toHaveLength(2);
    expect(await listRoundScoreCounts(connection.db, pool.id, round.id)).toEqual([]);
  });

  it('adds up exact scores and right results up to the round, for a score league (#469)', async () => {
    const { round, pool, anaIn } = await setUp();
    const [next] = await connection.db
      .insert(rounds)
      .values({ seasonId: round.seasonId, number: round.number + 1 })
      .returning();
    if (!next) throw new Error('inserted');
    const row = { poolId: pool.id, membershipId: anaIn.id, wrong: 0, missed: 0, rank: 1 };
    await connection.db.insert(roundStandings).values([
      { ...row, roundId: round.id, roundPoints: 4, exact: 1, correct: 2, totalPoints: 4 },
      { ...row, roundId: next.id, roundPoints: 7, exact: 2, correct: 3, totalPoints: 11 },
    ]);

    const [first] = await listSeasonTablePage(connection.db, pool.id, round.id, {
      limit: 50,
      offset: 0,
    });
    const [second] = await listSeasonTablePage(connection.db, pool.id, next.id, {
      limit: 50,
      offset: 0,
    });

    expect([first?.seasonExact, first?.seasonCorrect]).toEqual([1, 2]);
    expect([second?.seasonExact, second?.seasonCorrect]).toEqual([3, 5]);
    // The round's own board has only that round's (#599).
    const [ofRound] = await listRoundBoardPage(connection.db, pool.id, next.id, {
      limit: 3,
      offset: 0,
    });
    expect([ofRound?.exact, ofRound?.correct]).toEqual([2, 3]);
  });

  it('lists the pool’s table rows with names, imported players included', async () => {
    const { round, pool, anaIn, benIn, devIn } = await setUp();
    const row = { poolId: pool.id, roundId: round.id, wrong: 0, missed: 0 };
    await connection.db.insert(roundStandings).values([
      { ...row, membershipId: devIn.id, roundPoints: 1, correct: 1, totalPoints: 1, rank: 2 },
      { ...row, membershipId: anaIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
      { ...row, membershipId: benIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
    ]);

    const table = await listSeasonTablePage(connection.db, pool.id, round.id, {
      limit: 50,
      offset: 0,
    });

    // Ben left the league, so he is not in the table.
    expect(table).toEqual([
      expect.objectContaining({
        membershipId: anaIn.id,
        name: 'Ana',
        roundPoints: 2,
        rank: 1,
        position: 1,
        tiedWith: 1,
        leaderPoints: 2,
        players: 2,
      }),
      expect.objectContaining({
        membershipId: devIn.id,
        userId: null,
        name: null,
        placeholderName: 'Dev',
        rank: 2,
        position: 2,
      }),
    ]);
    expect(await listScoredRounds(connection.db, pool.id)).toEqual([
      expect.objectContaining({ roundId: round.id, roundNumber: 1, players: 2 }),
    ]);
  });

  describe('a league of 200 players (#449)', () => {
    /**
     * Two scored rounds. Players P001 to P200 are ranked in that order after round 2, except that
     * P002 and P003 share second place. In round 2, P200 scores the most.
     */
    const setUpBig = async () => {
      const first = await make.round(1);
      const [second] = await connection.db
        .insert(rounds)
        .values({ seasonId: first.seasonId, number: 2 })
        .returning();
      if (!second) throw new Error('inserted');
      const owner = await make.user('Owner');
      const pool = await make.pool(first.seasonId, owner.id);
      const players = await connection.db
        .insert(memberships)
        .values(
          Array.from({ length: 200 }, (_, i) => ({
            poolId: pool.id,
            status: 'active' as const,
            placeholderName: `P${String(i + 1).padStart(3, '0')}`,
          })),
        )
        .returning();
      const byName = new Map(players.map((player) => [player.placeholderName, player.id]));
      const id = (n: number) => byName.get(`P${String(n).padStart(3, '0')}`) ?? '';
      const rank = (n: number) => (n === 3 ? 2 : n);
      await connection.db.insert(roundStandings).values(
        Array.from({ length: 200 }, (_, i) => [
          {
            poolId: pool.id,
            roundId: first.id,
            membershipId: id(i + 1),
            roundPoints: 1,
            correct: 1,
            wrong: 0,
            missed: 0,
            totalPoints: 1,
            rank: 1,
          },
          {
            poolId: pool.id,
            roundId: second.id,
            membershipId: id(i + 1),
            roundPoints: i === 199 ? 9 : i % 3,
            correct: i === 199 ? 9 : i % 3,
            wrong: 0,
            missed: 0,
            totalPoints: 1000 - rank(i + 1),
            rank: rank(i + 1),
          },
        ]).flat(),
      );
      return { first, second, pool, id };
    };

    it('reads one page of the table at a time, with places worked out over everyone', async () => {
      const { second, pool, id } = await setUpBig();
      const page = await listSeasonTablePage(connection.db, pool.id, second.id, {
        limit: 50,
        offset: 50,
      });
      expect(page).toHaveLength(50);
      expect(page[0]).toMatchObject({
        placeholderName: 'P051',
        position: 51,
        rank: 51,
        players: 200,
        leaderPoints: 999,
      });
      expect(page.at(-1)).toMatchObject({ placeholderName: 'P100', position: 100 });

      const top = await listSeasonTablePage(connection.db, pool.id, second.id, {
        limit: 3,
        offset: 0,
      });
      expect(top.map((row) => [row.placeholderName, row.rank, row.tiedWith])).toEqual([
        ['P001', 1, 1],
        ['P002', 2, 2],
        ['P003', 2, 2],
      ]);

      expect(await findSeasonTableRow(connection.db, pool.id, second.id, id(137))).toMatchObject({
        placeholderName: 'P137',
        position: 137,
      });
      expect(
        await findSeasonTableRow(connection.db, pool.id, second.id, crypto.randomUUID()),
      ).toBeUndefined();
    });

    it('reads movement and form only for the players asked for', async () => {
      const { first, second, pool, id } = await setUpBig();
      const rows = await listStandingsOf(
        connection.db,
        pool.id,
        [first.id, second.id],
        [id(10), id(11)],
      );
      expect(rows).toHaveLength(4);
      expect(rows).toContainEqual({
        roundId: second.id,
        membershipId: id(10),
        roundPoints: 0,
        rank: 10,
      });
      expect(await listStandingsOf(connection.db, pool.id, [first.id], [])).toEqual([]);
    });

    it('pages the round leaderboard by points in the round', async () => {
      const { second, pool, id } = await setUpBig();
      const page = await listRoundBoardPage(connection.db, pool.id, second.id, {
        limit: 50,
        offset: 0,
      });
      expect(page).toHaveLength(50);
      expect(page[0]).toMatchObject({
        placeholderName: 'P200',
        roundPoints: 9,
        roundRank: 1,
        tiedWith: 1,
        position: 1,
        players: 200,
      });
      // Players on 2 points (every third one) come next, sharing second place.
      expect(page[1]).toMatchObject({ placeholderName: 'P003', roundRank: 2, tiedWith: 66 });

      const mine = await findRoundBoardRow(connection.db, pool.id, second.id, id(1));
      // P001 scored 0, with the 67 others on 0 points after everyone on 9, 2 and 1.
      expect(mine).toMatchObject({ roundPoints: 0, roundRank: 134, position: 134 });

      const some = await listRoundBoardRowsOf(connection.db, pool.id, second.id, [id(1), id(200)]);
      expect(some).toHaveLength(2);
      expect(some).toContainEqual(
        expect.objectContaining({ placeholderName: 'P200', roundPoints: 9, roundRank: 1 }),
      );
      expect(some).toContainEqual(expect.objectContaining({ roundPoints: 0, roundRank: 134 }));
      expect(await listRoundBoardRowsOf(connection.db, pool.id, second.id, [])).toEqual([]);

      const picksOfPage = await listRoundPicks(connection.db, pool.id, second.id, []);
      expect(picksOfPage).toEqual([]);
    });

    it('gives each round’s leaders and the viewer’s own place, not every row', async () => {
      const { first, second, pool, id } = await setUpBig();
      const rows = await listRoundLeaders(connection.db, pool.id, id(5));
      const inFirst = rows.filter((row) => row.roundId === first.id);
      const inSecond = rows.filter((row) => row.roundId === second.id);
      // Round 1: everyone shares the top; the viewer comes first, then one more name.
      expect(inFirst.map((row) => row.placeholderName)).toEqual(['P005', 'P001']);
      expect(inFirst[0]).toMatchObject({ roundRank: 1, tiedWith: 200, topCorrect: 1 });
      // Round 2: P200 leads alone; P005 has 1 point, behind P200 and the 66 players on 2.
      expect(inSecond).toEqual([
        expect.objectContaining({ placeholderName: 'P200', roundRank: 1, tiedWith: 1 }),
        expect.objectContaining({ placeholderName: 'P005', roundRank: 68, tiedWith: 66 }),
      ]);
    });

    it('finds the most correct picks in a round and lists one player’s rounds', async () => {
      const { first, second, pool, id } = await setUpBig();
      expect(await findMostCorrect(connection.db, pool.id)).toEqual({
        name: null,
        placeholderName: 'P200',
        correct: 9,
        roundNumber: 2,
      });
      expect(await listMemberStandings(connection.db, pool.id, id(3))).toEqual([
        { roundId: first.id, roundNumber: 1, roundPoints: 1, correct: 1 },
        { roundId: second.id, roundNumber: 2, roundPoints: 2, correct: 2 },
      ]);
    });
  });

  it('lists the player’s own row for a round in each league they are still in (#446)', async () => {
    const { round, pool, ana, anaIn, caiIn } = await setUp();
    const other = await make.pool(round.seasonId, ana.id);
    const anaInOther = await make.membership({ poolId: other.id, userId: ana.id });
    const left = await make.pool(round.seasonId, ana.id);
    const anaLeft = await make.membership({ poolId: left.id, userId: ana.id, status: 'left' });
    const row = { roundId: round.id, wrong: 0, missed: 0 };
    await connection.db.insert(roundStandings).values([
      {
        ...row,
        poolId: pool.id,
        membershipId: anaIn.id,
        roundPoints: 2,
        correct: 2,
        totalPoints: 9,
        rank: 1,
      },
      {
        ...row,
        poolId: pool.id,
        membershipId: caiIn.id,
        roundPoints: 1,
        correct: 1,
        totalPoints: 4,
        rank: 2,
      },
      {
        ...row,
        poolId: other.id,
        membershipId: anaInOther.id,
        roundPoints: 3,
        correct: 1,
        totalPoints: 3,
        rank: 4,
      },
      {
        ...row,
        poolId: left.id,
        membershipId: anaLeft.id,
        roundPoints: 5,
        correct: 5,
        totalPoints: 5,
        rank: 1,
      },
    ]);

    const mine = await listMyRoundStandings(connection.db, ana.id, round.id);

    expect(mine).toHaveLength(2);
    expect(mine).toEqual(
      expect.arrayContaining([
        { poolId: pool.id, roundPoints: 2, correct: 2, rank: 1, totalPoints: 9 },
        { poolId: other.id, roundPoints: 3, correct: 1, rank: 4, totalPoints: 3 },
      ]),
    );
  });
});
