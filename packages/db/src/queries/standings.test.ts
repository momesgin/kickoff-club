import { computeStandings } from '@kickoff/core';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { isRescoreDue, listPoolsToRescore, loadPoolScoring, saveStandings } from './standings.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);

describe('standings queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A pool with two players and two rounds of one match each; round 1 finished 2-0. */
  const setUp = async () => {
    const first = await make.round(1);
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('inserted');
    const ana = await make.user('Ana');
    const pool = await make.pool(first.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    const ben = await make.user('Ben');
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id });
    const m1 = await make.match({
      roundId: first.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
    });
    const m2 = await make.match({ roundId: second.id, kickoffAt: at('2026-08-29T14:00:00Z') });
    await connection.db.insert(results).values({ matchId: m1.id, homeScore: 2, awayScore: 0 });
    const reveal = { sideRevealedAt: at('2026-08-22T14:00:00Z') };
    await connection.db.insert(picks).values([
      { userId: ana.id, matchId: m1.id, side: 'home', ...reveal },
      { userId: ben.id, matchId: m1.id, side: 'away', ...reveal },
    ]);
    return { first, second, pool, ana, anaIn, benIn, m1, m2 };
  };

  const lock = (roundId: string, lockedAt: Date) =>
    connection.db.update(rounds).set({ lockedAt }).where(eq(rounds.id, roundId));

  it('says whether a pool’s table is out of date (#599)', async () => {
    const { pool } = await setUp();
    expect(await isRescoreDue(connection.db, pool.id)).toBe(true);

    await connection.db.update(pools).set({ rescoreFromRound: null }).where(eq(pools.id, pool.id));

    expect(await isRescoreDue(connection.db, pool.id)).toBe(false);
  });

  it('has nothing to score before a round locks', async () => {
    const { pool } = await setUp();

    expect(await loadPoolScoring(connection.db, pool.id)).toMatchObject({ rounds: [] });
  });

  it('loads locked rounds with results and revealed picks', async () => {
    const { first, pool, anaIn, benIn, m1 } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));

    expect((await listPoolsToRescore(connection.db)).map((p) => p.poolId)).toContain(pool.id);
    const input = await loadPoolScoring(connection.db, pool.id);
    expect(input).toEqual({
      rules: { pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 },
      players: [anaIn.id, benIn.id],
      rounds: [
        { id: first.id, matches: [{ id: m1.id, status: 'finished', score: { home: 2, away: 0 } }] },
      ],
      picks: new Map([
        [anaIn.id, new Map([[m1.id, { tap: 'home', score: null }]])],
        [benIn.id, new Map([[m1.id, { tap: 'away', score: null }]])],
      ]),
    });
  });

  it('stops before a round that still has a sealed pick', async () => {
    const { first, second, pool, ana, m2 } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    await lock(second.id, at('2026-08-29T14:00:00Z'));
    await connection.db
      .insert(picks)
      .values({ userId: ana.id, matchId: m2.id, sideCiphertext: 'c', sideDrandRound: 1 });

    const input = await loadPoolScoring(connection.db, pool.id);

    expect(input?.rounds.map((r) => r.id)).toEqual([first.id]);
  });

  it('scores typed scores in a score league, and waits only on sealed scores', async () => {
    const { first, second, pool, ana, anaIn, benIn, m1, m2 } = await setUp();
    await connection.db
      .update(poolRules)
      .set({ pickStyle: 'score' })
      .where(eq(poolRules.poolId, pool.id));
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    await lock(second.id, at('2026-08-29T14:00:00Z'));
    await connection.db
      .update(picks)
      .set({ homeGoals: 2, awayGoals: 0, scoreRevealedAt: at('2026-08-22T14:00:00Z') })
      .where(eq(picks.userId, ana.id));
    // A sealed tap holds nothing back in a score league.
    await connection.db
      .insert(picks)
      .values({ userId: ana.id, matchId: m2.id, sideCiphertext: 'c', sideDrandRound: 1 });

    let input = await loadPoolScoring(connection.db, pool.id);
    expect(input?.rounds.map((r) => r.id)).toEqual([first.id, second.id]);
    expect(input?.picks).toEqual(
      new Map([[anaIn.id, new Map([[m1.id, { tap: 'home', score: { home: 2, away: 0 } }]])]]),
    );
    if (!input) throw new Error('pool exists');
    const rows = computeStandings(input).filter((row) => row.roundId === first.id);
    expect(rows.map((r) => [r.membershipId, r.roundPoints, r.exact])).toEqual([
      [anaIn.id, 3, 1],
      [benIn.id, 0, 0],
    ]);
    await saveStandings(connection.db, pool.id, rows);
    const [saved] = await connection.db
      .select({ exact: roundStandings.exact })
      .from(roundStandings)
      .where(eq(roundStandings.membershipId, anaIn.id));
    expect(saved?.exact).toBe(1);

    // A sealed score does.
    await connection.db
      .update(picks)
      .set({ scoreCiphertext: 'g', scoreDrandRound: 1 })
      .where(eq(picks.matchId, m2.id));
    input = await loadPoolScoring(connection.db, pool.id);
    expect(input?.rounds.map((r) => r.id)).toEqual([first.id]);
  });

  it('marks the league to score again when a score opens', async () => {
    const { first, pool, ana, m1 } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    await connection.db.update(pools).set({ rescoreFromRound: null }).where(eq(pools.id, pool.id));

    await connection.db
      .update(picks)
      .set({ homeGoals: 1, awayGoals: 0, scoreRevealedAt: at('2026-08-22T14:00:00Z') })
      .where(and(eq(picks.userId, ana.id), eq(picks.matchId, m1.id)));

    expect((await listPoolsToRescore(connection.db)).map((p) => p.poolId)).toContain(pool.id);
  });

  it('starts from the pool’s first counted round', async () => {
    const { first, second, pool } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    await lock(second.id, at('2026-08-29T14:00:00Z'));
    await connection.db
      .update(poolRules)
      .set({ startsFromRoundId: second.id })
      .where(eq(poolRules.poolId, pool.id));

    const input = await loadPoolScoring(connection.db, pool.id);

    expect(input?.rounds.map((r) => r.id)).toEqual([second.id]);
  });

  it('is null for a pool that doesn’t exist', async () => {
    expect(await loadPoolScoring(connection.db, '00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('saves the table, rewrites only what changed and drops rows no longer in it', async () => {
    const { first, second, pool, anaIn, benIn } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    const input = await loadPoolScoring(connection.db, pool.id);
    if (!input) throw new Error('pool exists');
    const rows = computeStandings(input);

    expect(await saveStandings(connection.db, pool.id, rows)).toBe(2);
    expect(await saveStandings(connection.db, pool.id, rows)).toBe(0);
    const saved = await connection.db
      .select()
      .from(roundStandings)
      .where(eq(roundStandings.poolId, pool.id));
    expect(saved.map((r) => [r.membershipId, r.totalPoints, r.rank])).toEqual(
      expect.arrayContaining([
        [anaIn.id, 1, 1],
        [benIn.id, 0, 2],
      ]),
    );

    // A corrected result swaps the places.
    const swapped = rows.map((r) => ({
      ...r,
      totalPoints: r.membershipId === anaIn.id ? 0 : 1,
      rank: r.membershipId === anaIn.id ? 2 : 1,
    }));
    expect(await saveStandings(connection.db, pool.id, swapped)).toBe(2);

    // A row for a round that is no longer counted goes away.
    const stale = { ...rows[0], roundId: second.id } as (typeof rows)[number];
    await saveStandings(connection.db, pool.id, [...swapped, stale]);
    expect(await saveStandings(connection.db, pool.id, swapped)).toBe(1);
  });
});
