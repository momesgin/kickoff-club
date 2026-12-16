import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { poolActivity } from '../schema/activity.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findMemberName, listPoolActivity, recordActivity } from './activity.ts';

import type { DatabaseConnection } from '../database.ts';

describe('activity log queries (#44)', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('records admin actions and lists them newest first, for that pool only', async () => {
    const { db } = connection;
    const round = await make.round();
    const admin = await make.user('Mo');
    const pool = await make.pool(round.seasonId, admin.id);
    const other = await make.pool(round.seasonId, admin.id);

    await recordActivity(db, {
      poolId: pool.id,
      actorId: admin.id,
      details: { kind: 'request_answered', name: 'Sara K', approved: true },
      now: new Date('2026-12-10T19:12:00Z'),
    });
    await recordActivity(db, {
      poolId: pool.id,
      actorId: admin.id,
      details: { kind: 'reminder_sent', players: 3 },
      now: new Date('2026-12-11T11:30:00Z'),
    });
    await recordActivity(db, {
      poolId: other.id,
      actorId: admin.id,
      details: { kind: 'pool_renamed', name: 'Other' },
      now: new Date('2026-12-11T12:00:00Z'),
    });

    expect(await listPoolActivity(db, pool.id)).toEqual([
      {
        id: expect.any(String) as string,
        actorName: 'Mo',
        details: { kind: 'reminder_sent', players: 3 },
        at: new Date('2026-12-11T11:30:00Z'),
      },
      {
        id: expect.any(String) as string,
        actorName: 'Mo',
        details: { kind: 'request_answered', name: 'Sara K', approved: true },
        at: new Date('2026-12-10T19:12:00Z'),
      },
    ]);
    expect(
      (await listPoolActivity(db, pool.id, { kinds: ['request_answered'] })).map(
        (entry) => entry.details.kind,
      ),
    ).toEqual(['request_answered']);
    expect(await listPoolActivity(db, pool.id, { limit: 1 })).toHaveLength(1);
  });

  it('keeps starting points changes and added players (#443)', async () => {
    const { db } = connection;
    const round = await make.round();
    const admin = await make.user('Mo');
    const pool = await make.pool(round.seasonId, admin.id);
    const details = [
      { kind: 'starting_points_set', name: 'Sara K', from: 0, to: 42 },
      { kind: 'placeholder_added', name: 'Reza', points: 31 },
    ] as const;
    for (const [i, entry] of details.entries()) {
      await recordActivity(db, {
        poolId: pool.id,
        actorId: admin.id,
        details: entry,
        now: new Date(Date.UTC(2026, 11, 10 + i)),
      });
    }

    expect(
      (
        await listPoolActivity(db, pool.id, { kinds: ['starting_points_set', 'placeholder_added'] })
      ).map((entry) => entry.details),
    ).toEqual([...details].reverse());
    await expect(
      recordActivity(db, {
        poolId: pool.id,
        actorId: admin.id,
        details: { kind: 'starting_points_set', name: 'Sara K', from: 0, to: -1 },
        now: new Date(),
      }),
    ).rejects.toThrow();
  });

  it('refuses details that don’t fit their kind, and skips odd rows when reading', async () => {
    const { db } = connection;
    const round = await make.round();
    const admin = await make.user('Robin');
    const pool = await make.pool(round.seasonId, admin.id);
    await expect(
      recordActivity(db, {
        poolId: pool.id,
        actorId: admin.id,
        details: { kind: 'reminder_sent', players: 0 },
        now: new Date(),
      }),
    ).rejects.toThrow();
    await db
      .insert(poolActivity)
      .values({ poolId: pool.id, actorId: admin.id, kind: 'pool_renamed', details: {} });
    expect(await listPoolActivity(db, pool.id)).toEqual([]);
  });

  it('finds a member’s name, a person’s or an imported player’s', async () => {
    const round = await make.round();
    const admin = await make.user('Kaveh');
    const pool = await make.pool(round.seasonId, admin.id);
    const you = await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    const kim = await make.membership({ poolId: pool.id, placeholderName: 'Kim' });
    expect(await findMemberName(connection.db, pool.id, you.id)).toBe('Kaveh');
    expect(await findMemberName(connection.db, pool.id, kim.id)).toBe('Kim');
    expect(await findMemberName(connection.db, round.seasonId, kim.id)).toBeNull();
  });
});
