import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { poolRules } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { fillTestPicks, loadTestPoolPicks } from './test-pool.ts';

import type { DatabaseConnection } from '../database.ts';
import type { PickStyle } from '@kickoff/core';

const lockedAt = new Date('2026-12-05T11:00:00Z');

describe('test pool picks', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A season with two locked rounds of five matches, one open round, and a pool of 12 players. */
  const league = async (pickStyle: PickStyle = 'home_away') => {
    const first = await make.round(1);
    await connection.db.update(rounds).set({ lockedAt }).where(eq(rounds.id, first.id));
    const [second, open] = await connection.db
      .insert(rounds)
      .values([
        { seasonId: first.seasonId, number: 2, lockedAt },
        { seasonId: first.seasonId, number: 3 },
      ])
      .returning();
    // Each round on its own day, so matches sort the same way in every league.
    for (const [week, round] of [first, second, open].entries()) {
      for (let n = 0; n < 5; n += 1) {
        await make.match({
          roundId: round?.id ?? '',
          kickoffAt: new Date(Date.UTC(2026, 11, 6 + 7 * week, 12 + n)),
        });
      }
    }
    const admin = await make.user('Sam');
    const pool = await make.pool(first.seasonId, admin.id);
    await connection.db.update(poolRules).set({ pickStyle }).where(eq(poolRules.poolId, pool.id));
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    for (let n = 0; n < 11; n += 1) {
      await make.membership({ poolId: pool.id, userId: (await make.user()).id });
    }
    return pool.id;
  };

  it('gives everyone an open pick in each locked match, with a few left out', async () => {
    const poolId = await league();
    const added = await fillTestPicks(connection.db, { poolId, seed: 1 });

    const data = await loadTestPoolPicks(connection.db, poolId);
    expect(data.rounds.map((round) => round.number)).toEqual([1, 2]);
    expect(data.rounds.every((round) => round.matches.length === 5)).toBe(true);
    expect(data.players).toHaveLength(12);
    expect(data.players[0]?.name).toBe('Sam');
    const total = data.players.reduce((sum, player) => sum + player.picks.size, 0);
    expect(total).toBe(added);
    expect(added).toBeLessThan(120);
    expect(added).toBeGreaterThan(90);
    const sides = new Set(data.players.flatMap((player) => [...player.picks.values()]));
    expect(sides).toEqual(new Set(['home', 'away']));

    const [pick] = await connection.db.select().from(picks).limit(1);
    expect(pick?.sideRevealedAt).toEqual(lockedAt);
  });

  it('changes nothing when run again with the same seed', async () => {
    const poolId = await league();
    await fillTestPicks(connection.db, { poolId, seed: 3 });
    const before = await loadTestPoolPicks(connection.db, poolId);

    expect(await fillTestPicks(connection.db, { poolId, seed: 3 })).toBe(0);
    expect(await loadTestPoolPicks(connection.db, poolId)).toEqual(before);
  });

  it('gives a score league typed scores, open at the deadline', async () => {
    await connection.db.delete(picks);
    const poolId = await league('score');
    await fillTestPicks(connection.db, { poolId, seed: 2 });

    const rows = await connection.db.select().from(picks);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.side === null && row.homeGoals !== null)).toBe(true);
    expect(rows.every((row) => row.scoreRevealedAt?.getTime() === lockedAt.getTime())).toBe(true);
  });

  it('gives the same picks for the same seed', async () => {
    const one = await league('score');
    const two = await league('score');
    await fillTestPicks(connection.db, { poolId: one, seed: 7 });
    await fillTestPicks(connection.db, { poolId: two, seed: 7 });

    // Each player's picks in match order, since the picks map keeps the order the rows came
    // back in. Players who joined in the same millisecond can come in either order, so the
    // players are compared without their order.
    const sidesOf = async (poolId: string) => {
      const data = await loadTestPoolPicks(connection.db, poolId);
      const matchIds = data.rounds.flatMap((round) => round.matches.map((match) => match.id));
      return data.players
        .map((player) => matchIds.map((id) => player.picks.get(id) ?? 'none'))
        .sort((a, b) => a.join().localeCompare(b.join()));
    };
    const first = await sidesOf(one);
    expect(await sidesOf(two)).toEqual(first);
    expect(new Set(first.flat())).toEqual(new Set(['home', 'draw', 'away', 'none']));
  });
});
