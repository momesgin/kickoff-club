import { computeStandings } from '@kickoff/core';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { listPoolsToScore, loadPoolScoring, saveStandings } from './standings.ts';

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
    const benIn = await make.membership({ poolId: pool.id, userId: (await make.user('Ben')).id });
    const m1 = await make.match({
      roundId: first.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
    });
    const m2 = await make.match({ roundId: second.id, kickoffAt: at('2026-08-29T14:00:00Z') });
    await connection.db.insert(results).values({ matchId: m1.id, homeScore: 2, awayScore: 0 });
    const reveal = { revealedAt: at('2026-08-22T14:00:00Z') };
    await connection.db.insert(picks).values([
      { membershipId: anaIn.id, matchId: m1.id, side: 'home', ...reveal },
      { membershipId: benIn.id, matchId: m1.id, side: 'away', ...reveal },
    ]);
    return { first, second, pool, anaIn, benIn, m1, m2 };
  };

  const lock = (roundId: string, lockedAt: Date) =>
    connection.db.update(rounds).set({ lockedAt }).where(eq(rounds.id, roundId));

  it('has nothing to score before a round locks', async () => {
    const { pool } = await setUp();

    expect(await listPoolsToScore(connection.db)).not.toContain(pool.id);
    expect(await loadPoolScoring(connection.db, pool.id)).toMatchObject({ rounds: [] });
  });

  it('loads locked rounds with results and revealed picks', async () => {
    const { first, pool, anaIn, benIn, m1 } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));

    expect(await listPoolsToScore(connection.db)).toContain(pool.id);
    const input = await loadPoolScoring(connection.db, pool.id);
    expect(input).toEqual({
      rules: { pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 },
      players: [anaIn.id, benIn.id],
      rounds: [
        { id: first.id, matches: [{ id: m1.id, status: 'finished', score: { home: 2, away: 0 } }] },
      ],
      picks: new Map([
        [anaIn.id, new Map([[m1.id, 'home']])],
        [benIn.id, new Map([[m1.id, 'away']])],
      ]),
    });
  });

  it('stops before a round that still has a sealed pick', async () => {
    const { first, second, pool, anaIn, m2 } = await setUp();
    await lock(first.id, at('2026-08-22T14:00:00Z'));
    await lock(second.id, at('2026-08-29T14:00:00Z'));
    await connection.db
      .insert(picks)
      .values({ membershipId: anaIn.id, matchId: m2.id, ciphertext: 'c', drandRound: 1 });

    const input = await loadPoolScoring(connection.db, pool.id);

    expect(input?.rounds.map((r) => r.id)).toEqual([first.id]);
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
