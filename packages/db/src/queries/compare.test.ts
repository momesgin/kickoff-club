import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findComparison } from './compare.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);

describe('findComparison', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** Ana from the start and Ben, in a league with two rounds past their deadline. */
  const setUp = async ({ benJoined = at('2026-08-01T00:00:00Z') } = {}) => {
    const { db } = connection;
    const first = await make.round(1);
    const lock = (id: string, iso: string) =>
      db
        .update(rounds)
        .set({ lockedAt: at(iso) })
        .where(eq(rounds.id, id));
    const [second] = await db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('inserted');
    await lock(first.id, '2026-08-22T14:00:00Z');
    await lock(second.id, '2026-08-29T14:00:00Z');
    const ana = await make.user('Ana');
    const ben = await make.user('Ben');
    const pool = await make.pool(first.seasonId, ana.id, 'score');
    const anaIn = await make.membership({
      poolId: pool.id,
      userId: ana.id,
      joinedAt: at('2026-08-01T00:00:00Z'),
    });
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id, joinedAt: benJoined });
    const save = (roundId: string, membershipId: string, points: number, picked = true) =>
      db.insert(roundStandings).values({
        poolId: pool.id,
        roundId,
        membershipId,
        roundPoints: points,
        exact: 0,
        correct: points,
        wrong: picked ? 10 - points : 0,
        missed: picked ? 0 : 10,
        totalPoints: points,
        rank: 1,
      });
    const compare = (them = benIn.id) =>
      findComparison(db, { poolId: pool.id, you: anaIn.id, them });
    const numbers = async (them?: string) =>
      (await compare(them))?.rounds.map((round) => round.roundNumber);
    return { first, second, pool, anaIn, benIn, save, compare, numbers };
  };

  it('has both players’ numbers in each round, in order', async () => {
    const { first, second, anaIn, benIn, save, compare } = await setUp();
    await save(second.id, anaIn.id, 4);
    await save(second.id, benIn.id, 6);
    await save(first.id, anaIn.id, 5);
    await save(first.id, benIn.id, 3);

    expect(await compare()).toMatchObject({
      name: 'Ben',
      rounds: [
        { roundNumber: 1, you: { points: 5, correct: 5, exact: 0 }, them: { points: 3 } },
        { roundNumber: 2, you: { points: 4 }, them: { points: 6 } },
      ],
    });
  });

  it('never has a round before its deadline, even with rows in the table', async () => {
    const { first, second, anaIn, benIn, save, numbers } = await setUp();
    for (const roundId of [first.id, second.id]) {
      await save(roundId, anaIn.id, 5);
      await save(roundId, benIn.id, 3);
    }
    await connection.db.update(rounds).set({ lockedAt: null }).where(eq(rounds.id, second.id));

    expect(await numbers()).toEqual([1]);
  });

  it('leaves out rounds from before a player joined, unless they picked in them', async () => {
    const { first, second, anaIn, benIn, save, numbers } = await setUp({
      benJoined: at('2026-08-25T00:00:00Z'),
    });
    await save(first.id, anaIn.id, 5);
    await save(first.id, benIn.id, 0, false);
    await save(second.id, anaIn.id, 5);
    // In the league by the deadline, and missed it: that one counts.
    await save(second.id, benIn.id, 0, false);
    expect(await numbers()).toEqual([2]);

    // Picks made in another league count in this one too.
    await connection.db
      .update(roundStandings)
      .set({ wrong: 10, missed: 0 })
      .where(eq(roundStandings.roundId, first.id));
    expect(await numbers()).toEqual([1, 2]);
  });

  it('has nothing to compare for an imported player without picks', async () => {
    const { first, pool, anaIn, save, compare } = await setUp();
    const dev = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    await save(first.id, anaIn.id, 5);
    await save(first.id, dev.id, 0, false);

    expect(await compare(dev.id)).toMatchObject({ placeholderName: 'Dev', rounds: [] });
  });

  it('finds nobody unless both are active in the league', async () => {
    const { benIn, compare } = await setUp();
    const other = await setUp();
    expect(await compare(other.benIn.id)).toBeUndefined();

    await connection.db
      .update(memberships)
      .set({ status: 'left' })
      .where(eq(memberships.id, benIn.id));
    expect(await compare()).toBeUndefined();
  });

  it('finds nobody for a viewer who left', async () => {
    const { anaIn, compare } = await setUp();
    await connection.db
      .update(memberships)
      .set({ status: 'left' })
      .where(eq(memberships.id, anaIn.id));

    expect(await compare()).toBeUndefined();
  });
});
