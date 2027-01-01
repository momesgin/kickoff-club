import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { poolRules } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findPoolSettings, updatePoolDetails } from './pool-settings.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');

describe('pool settings queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('reads the settings and says when the rules lock', async () => {
    const first = await make.round(1);
    const admin = await make.user('Admin');
    const pool = await make.pool(first.seasonId, admin.id);
    const [later] = await connection.db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 16 })
      .returning();
    await connection.db
      .update(poolRules)
      .set({ startsFromRoundId: later?.id ?? null })
      .where(eq(poolRules.poolId, pool.id));

    expect(await findPoolSettings(connection.db, pool.id)).toEqual({
      name: 'Friday Five-a-side',
      prizeNote: null,
      visibility: 'private',
      joinApproval: false,
      competitionName: 'Test League',
      competitionSlug: expect.any(String) as string,
      seasonName: '2026/27',
      roundLabel: 'Matchweek',
      pickStyle: 'home_away',
      pointsPerCorrectPick: 1,
      missedPickPoints: 0,
      startsFrom: 16,
      firstRound: 16,
      rulesLocked: false,
    });

    // A round before the pool starts doesn't lock its rules; its own first round does.
    await connection.db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, first.id));
    expect((await findPoolSettings(connection.db, pool.id))?.rulesLocked).toBe(false);
    await connection.db
      .update(rounds)
      .set({ lockedAt: now })
      .where(eq(rounds.id, later?.id ?? ''));
    expect((await findPoolSettings(connection.db, pool.id))?.rulesLocked).toBe(true);
  });

  it('renames a pool and sets or clears its prize note', async () => {
    const round = await make.round();
    const pool = await make.pool(round.seasonId, (await make.user()).id);
    const update = (changes: { name?: string; prizeNote?: string | null }) =>
      updatePoolDetails(connection.db, { poolId: pool.id, now, ...changes });

    expect(await update({ name: 'Sunday Picks', prizeNote: '£20 each' })).toBe(true);
    expect(await findPoolSettings(connection.db, pool.id)).toMatchObject({
      name: 'Sunday Picks',
      prizeNote: '£20 each',
    });
    expect(await update({ prizeNote: null })).toBe(true);
    expect((await findPoolSettings(connection.db, pool.id))?.prizeNote).toBeNull();
    expect(await findPoolSettings(connection.db, crypto.randomUUID())).toBeNull();
  });

  it('makes a league public and private again (#531)', async () => {
    const round = await make.round();
    const pool = await make.pool(round.seasonId, (await make.user()).id);

    expect(
      await updatePoolDetails(connection.db, { poolId: pool.id, now, visibility: 'public' }),
    ).toBe(true);
    expect((await findPoolSettings(connection.db, pool.id))?.visibility).toBe('public');
    await updatePoolDetails(connection.db, {
      poolId: pool.id,
      now,
      visibility: 'private',
      joinApproval: true,
    });
    expect(await findPoolSettings(connection.db, pool.id)).toMatchObject({
      visibility: 'private',
      joinApproval: true,
    });
  });
});
