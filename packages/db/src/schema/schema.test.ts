import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { results } from './matches.ts';
import { picks } from './picks.ts';
import { memberships, pools } from './pools.ts';
import { users } from './users.ts';

import type { DatabaseConnection } from '../database.ts';

// The database enforces these rules too, so a bug in app code can't write bad data.
describe('schema constraints', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('derives the result outcome from the score', async () => {
    const round = await make.round();
    const scores = [
      [2, 0, 'home'],
      [0, 0, 'draw'],
      [1, 3, 'away'],
    ] as const;

    for (const [homeScore, awayScore, outcome] of scores) {
      const match = await make.match({ roundId: round.id, kickoffAt: new Date() });
      const [row] = await connection.db
        .insert(results)
        .values({ matchId: match.id, homeScore, awayScore })
        .returning();
      expect(row?.outcome).toBe(outcome);
    }
  });

  it('rejects a match of a team against itself', async () => {
    const round = await make.round();
    const team = await make.team();

    await expect(
      make.match({
        roundId: round.id,
        kickoffAt: new Date(),
        homeTeamId: team.id,
        awayTeamId: team.id,
      }),
    ).rejects.toThrow();
  });

  it('rejects kit colours that are not upper-case #RRGGBB', async () => {
    await expect(make.team({ mainColour: 'red' })).rejects.toThrow();
    await expect(make.team({ backupColour: '#ffffff' })).rejects.toThrow();
  });

  it('rejects display names over 30 characters and mixed-case emails', async () => {
    await expect(make.user('x'.repeat(31))).rejects.toThrow();
    await expect(
      connection.db.insert(users).values({ name: 'Mo', email: 'Mo@Example.com' }),
    ).rejects.toThrow();
  });

  it('rejects a pick that is neither sealed nor revealed', async () => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    const match = await make.match({ roundId: round.id, kickoffAt: new Date() });

    await expect(
      connection.db.insert(picks).values({ membershipId: membership.id, matchId: match.id }),
    ).rejects.toThrow();
  });

  it('keeps a person in a pool once, but allows many placeholders', async () => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    await make.membership({ poolId: pool.id, userId: user.id });

    await expect(make.membership({ poolId: pool.id, userId: user.id })).rejects.toThrow();
    await make.membership({ poolId: pool.id, placeholderName: 'Sal' });
    await make.membership({ poolId: pool.id, placeholderName: 'Killa' });
  });

  it('deletes a person’s memberships and picks with their account, but keeps the pool', async () => {
    const round = await make.round();
    const owner = await make.user();
    const pool = await make.pool(round.seasonId, owner.id);
    const membership = await make.membership({ poolId: pool.id, userId: owner.id });
    const match = await make.match({ roundId: round.id, kickoffAt: new Date() });
    await connection.db
      .insert(picks)
      .values({ membershipId: membership.id, matchId: match.id, ciphertext: 'x', drandRound: 1 });

    await connection.db.delete(users).where(eq(users.id, owner.id));

    await expect(
      connection.db.select().from(memberships).where(eq(memberships.poolId, pool.id)),
    ).resolves.toEqual([]);
    await expect(
      connection.db.select().from(picks).where(eq(picks.matchId, match.id)),
    ).resolves.toEqual([]);
    const [kept] = await connection.db.select().from(pools).where(eq(pools.id, pool.id));
    expect(kept?.createdBy).toBeNull();
  });
});
