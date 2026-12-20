import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { aiSpend } from '../schema/imports.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { deletePool } from './delete-pool.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-15T12:00:00Z');

describe('deletePool', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setup = async () => {
    const first = await make.round(1);
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('No second round');
    const [admin, sara, kim, late] = [
      await make.user('Mo'),
      await make.user('Sara'),
      await make.user('Kim'),
      await make.user('Late'),
    ];
    const pool = await make.pool(first.seasonId, admin.id);
    const rows = {
      admin: await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' }),
      sara: await make.membership({ poolId: pool.id, userId: sara.id }),
      kim: await make.membership({ poolId: pool.id, userId: kim.id, role: 'co_admin' }),
      late: await make.membership({ poolId: pool.id, userId: late.id }),
      imported: await make.membership({ poolId: pool.id, placeholderName: 'Ali F' }),
      left: await make.membership({
        poolId: pool.id,
        userId: (await make.user('Gone')).id,
        status: 'left',
      }),
    };
    const standing = (
      roundId: string,
      membershipId: string,
      values: { rank: number; total: number; correct: number; wrong: number; missed?: number },
    ) => ({
      poolId: pool.id,
      roundId,
      membershipId,
      roundPoints: values.correct,
      correct: values.correct,
      wrong: values.wrong,
      missed: values.missed ?? 0,
      totalPoints: values.total,
      rank: values.rank,
    });
    await connection.db
      .insert(roundStandings)
      .values([
        standing(first.id, rows.admin.id, { rank: 1, total: 6, correct: 6, wrong: 4 }),
        standing(first.id, rows.sara.id, { rank: 2, total: 5, correct: 5, wrong: 5 }),
        standing(first.id, rows.kim.id, { rank: 3, total: 3, correct: 3, wrong: 7 }),
        standing(first.id, rows.imported.id, { rank: 4, total: 2, correct: 2, wrong: 8 }),
        standing(second.id, rows.admin.id, { rank: 2, total: 10, correct: 4, wrong: 6 }),
        standing(second.id, rows.sara.id, { rank: 1, total: 12, correct: 7, wrong: 3 }),
        standing(second.id, rows.kim.id, { rank: 3, total: 7, correct: 4, wrong: 5, missed: 1 }),
        standing(second.id, rows.imported.id, { rank: 3, total: 7, correct: 5, wrong: 5 }),
      ]);
    return { pool, first, admin, sara, kim, rows };
  };

  const poolExists = async (poolId: string) =>
    (await connection.db.select().from(pools).where(eq(pools.id, poolId))).length > 0;

  it('deletes the pool and everything in it, and returns each player’s recap', async () => {
    const { pool, first, admin, sara } = await setup();
    const match = await make.match({ roundId: first.id, kickoffAt: now });
    // A pick belongs to the player and counts in their other pools, so it stays (#445).
    await connection.db.insert(picks).values({
      userId: sara.id,
      matchId: match.id,
      sideCiphertext: 'sealed',
      sideDrandRound: 1,
    });
    await connection.db
      .insert(aiSpend)
      .values({ poolId: pool.id, purpose: 'assistant', cost: 5, createdAt: now });

    const result = await deletePool(connection.db, { poolId: pool.id, userId: admin.id });

    expect(result).toMatchObject({
      deleted: true,
      poolName: 'Friday Five-a-side',
      competitionName: 'Test League',
      seasonName: '2026/27',
      roundLabel: 'Matchweek',
      tableSize: 4,
      leaders: { names: ['Sara'], points: 12 },
    });
    if (!result.deleted) return;
    expect(result.players.map((player) => [player.name, player.standing])).toEqual([
      ['Kim', { rank: 3, shared: true, points: 7, correct: 7, exact: null, picks: 20, rounds: 2 }],
      ['Late', null],
      [
        'Mo',
        { rank: 2, shared: false, points: 10, correct: 10, exact: null, picks: 20, rounds: 2 },
      ],
      [
        'Sara',
        { rank: 1, shared: false, points: 12, correct: 12, exact: null, picks: 20, rounds: 2 },
      ],
    ]);
    expect(result.players.every((player) => player.email.endsWith('@example.com'))).toBe(true);

    expect(await poolExists(pool.id)).toBe(false);
    const left = await connection.db
      .select()
      .from(memberships)
      .where(eq(memberships.poolId, pool.id));
    expect(left).toEqual([]);
    expect(await connection.db.select().from(picks).where(eq(picks.userId, sara.id))).toHaveLength(
      1,
    );
    const spend = await connection.db.select().from(aiSpend).where(eq(aiSpend.cost, 5));
    expect(spend.map((row) => row.poolId)).toEqual([null]);
  });

  it('names everyone who shares first place', async () => {
    const round = await make.round(1);
    const [admin, sara] = [await make.user('Mo'), await make.user('Sara')];
    const pool = await make.pool(round.seasonId, admin.id);
    const mine = await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    const hers = await make.membership({ poolId: pool.id, userId: sara.id });
    await connection.db.insert(roundStandings).values(
      [mine, hers].map((row) => ({
        poolId: pool.id,
        roundId: round.id,
        membershipId: row.id,
        roundPoints: 4,
        correct: 4,
        wrong: 6,
        missed: 0,
        totalPoints: 4,
        rank: 1,
      })),
    );

    const result = await deletePool(connection.db, { poolId: pool.id, userId: admin.id });

    expect(result).toMatchObject({ deleted: true, leaders: { names: ['Mo', 'Sara'], points: 4 } });
  });

  it('has no table to share before the first reveal', async () => {
    const round = await make.round(1);
    const admin = await make.user('Mo');
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });

    const result = await deletePool(connection.db, { poolId: pool.id, userId: admin.id });

    expect(result).toMatchObject({ deleted: true, tableSize: 0, leaders: null });
    if (result.deleted) expect(result.players[0]?.standing).toBeNull();
  });

  it('leaves the pool alone for a co-admin, a player or someone outside it', async () => {
    const { pool, sara, kim } = await setup();
    const stranger = await make.user('Stranger');

    for (const userId of [sara.id, kim.id, stranger.id]) {
      expect(await deletePool(connection.db, { poolId: pool.id, userId })).toEqual({
        deleted: false,
      });
    }
    expect(await poolExists(pool.id)).toBe(true);
  });

  it('leaves the pool alone for an admin whose membership is no longer active', async () => {
    const { pool, admin, rows } = await setup();
    await connection.db
      .update(memberships)
      .set({ status: 'left' })
      .where(eq(memberships.id, rows.admin.id));

    expect(await deletePool(connection.db, { poolId: pool.id, userId: admin.id })).toEqual({
      deleted: false,
    });
    expect(await poolExists(pool.id)).toBe(true);
  });
});
