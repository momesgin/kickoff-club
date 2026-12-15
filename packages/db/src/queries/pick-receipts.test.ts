import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { claimPickReceipt, releasePickReceipt } from './pick-receipts.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-11T10:00:00Z');

describe('pick receipt queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round(15);
    const user = await make.user('Mo');
    const pool = await make.pool(round.seasonId, user.id);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    return { membershipId: membership.id, roundId: round.id };
  };

  it('claims a receipt once per player and round', async () => {
    const ids = await setUp();

    expect(await claimPickReceipt(connection.db, { ...ids, now })).toBe(true);
    expect(await claimPickReceipt(connection.db, { ...ids, now })).toBe(false);
  });

  it('claims again after a release', async () => {
    const ids = await setUp();
    await claimPickReceipt(connection.db, { ...ids, now });

    await releasePickReceipt(connection.db, ids);

    expect(await claimPickReceipt(connection.db, { ...ids, now })).toBe(true);
  });
});
