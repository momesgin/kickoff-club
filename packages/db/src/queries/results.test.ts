import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  listMyRoundStandings,
  listPoolStandings,
  listRoundPickSplits,
  listRoundPicks,
  listSeasonRounds,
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
        matches: [
          { kickoffAt: early.kickoffAt, status: 'finished' },
          { kickoffAt: late.kickoffAt, status: 'scheduled' },
        ],
      },
      {
        id: second.id,
        number: 2,
        lockedAt: at('2026-08-29T14:00:00Z'),
        matches: [{ kickoffAt: at('2026-08-29T14:00:00Z'), status: 'scheduled' }],
      },
    ]);
  });

  it('counts revealed picks of active players only', async () => {
    const { round, pool, ana, ben, cai, early, late } = await setUp();
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: early.id, side: 'home', revealedAt },
      { userId: cai.id, matchId: early.id, side: 'home', revealedAt },
      { userId: ben.id, matchId: early.id, side: 'away', revealedAt },
      { userId: ana.id, matchId: late.id, side: 'away', revealedAt },
      // Still sealed: never counted.
      { userId: cai.id, matchId: late.id, ciphertext: 'sealed', drandRound: 1 },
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
      { userId: ana.id, matchId: early.id, side: 'home', revealedAt },
      { userId: ben.id, matchId: early.id, side: 'away', revealedAt },
      { userId: cai.id, matchId: late.id, ciphertext: 'sealed', drandRound: 1 },
    ]);

    expect(await listRoundPicks(connection.db, pool.id, round.id)).toEqual([
      { membershipId: anaIn.id, matchId: early.id, side: 'home' },
    ]);
  });

  it('reads a draw pick as away in a home/away pool, and as a draw elsewhere (#445)', async () => {
    const { round, pool, ana, cai, anaIn, caiIn, early } = await setUp();
    const drawPool = await make.pool(round.seasonId, ana.id);
    await connection.db
      .update(poolRules)
      .set({ pickStyle: 'home_draw_away' })
      .where(eq(poolRules.poolId, drawPool.id));
    const anaInDraw = await make.membership({ poolId: drawPool.id, userId: ana.id });
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: early.id, side: 'draw', revealedAt },
      { userId: cai.id, matchId: early.id, side: 'away', revealedAt },
    ]);

    expect(await listRoundPicks(connection.db, pool.id, round.id)).toEqual(
      expect.arrayContaining([
        { membershipId: anaIn.id, matchId: early.id, side: 'away' },
        { membershipId: caiIn.id, matchId: early.id, side: 'away' },
      ]),
    );
    expect(await listRoundPickSplits(connection.db, pool.id, round.id)).toEqual([
      { matchId: early.id, side: 'away', players: 2 },
    ]);
    expect(await listRoundPicks(connection.db, drawPool.id, round.id)).toEqual([
      { membershipId: anaInDraw.id, matchId: early.id, side: 'draw' },
    ]);
  });

  it('lists the pool’s table rows with names, imported players included', async () => {
    const { round, pool, anaIn, benIn, devIn } = await setUp();
    const row = { poolId: pool.id, roundId: round.id, wrong: 0, missed: 0 };
    await connection.db.insert(roundStandings).values([
      { ...row, membershipId: devIn.id, roundPoints: 1, correct: 1, totalPoints: 1, rank: 2 },
      { ...row, membershipId: anaIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
      { ...row, membershipId: benIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
    ]);

    const table = await listPoolStandings(connection.db, pool.id);

    expect(table).toEqual([
      expect.objectContaining({
        roundId: round.id,
        membershipId: anaIn.id,
        name: 'Ana',
        roundPoints: 2,
        rank: 1,
      }),
      expect.objectContaining({
        membershipId: devIn.id,
        userId: null,
        name: null,
        placeholderName: 'Dev',
        rank: 2,
      }),
    ]);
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
