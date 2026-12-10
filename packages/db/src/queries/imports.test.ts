import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  deleteImportReading,
  findImportReading,
  findReadingByFingerprint,
  listImportReadings,
  monthlyAiSpend,
  reserveAiSpend,
  saveImportReading,
  settleAiSpend,
} from './imports.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');
const caps = { perPool: 1000, total: 1500 };

describe('import queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const newPool = async () => {
    const round = await make.round();
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    return { pool, admin };
  };

  it('holds spend to the pool and total caps, per calendar month', async () => {
    const { db } = connection;
    const { pool } = await newPool();
    const { pool: other } = await newPool();
    const reserve = (poolId: string, upTo: number, at = now) =>
      reserveAiSpend(db, { poolId, purpose: 'test', upTo, caps, now: at });

    const first = await reserve(pool.id, 600);
    expect(first.status).toBe('reserved');
    expect(await reserve(pool.id, 600)).toEqual({ status: 'over-cap', cap: 'pool' });

    // Settling lowers the reservation to what the call cost, which frees room.
    if (first.status !== 'reserved') throw new Error('expected a reservation');
    await settleAiSpend(db, first.id, 100);
    // Settling never raises it.
    await settleAiSpend(db, first.id, 5000);
    expect(await monthlyAiSpend(db, pool.id, now)).toEqual({ pool: 100, total: 100 });
    expect((await reserve(pool.id, 600)).status).toBe('reserved');

    // 700 spent in all: another pool can't take 900 more.
    expect(await reserve(other.id, 900)).toEqual({ status: 'over-cap', cap: 'total' });
    expect(await monthlyAiSpend(db, other.id, now)).toEqual({ pool: 0, total: 700 });

    // A new month starts from nothing.
    const january = new Date('2027-01-01T00:00:00Z');
    expect((await reserve(other.id, 900, january)).status).toBe('reserved');
  });

  it('saves a reading once per image and keeps it to its pool', async () => {
    const { db } = connection;
    const { pool, admin } = await newPool();
    const { pool: other } = await newPool();
    const input = {
      poolId: pool.id,
      uploadedBy: admin.id,
      fingerprint: 'abc',
      reading: { kind: 'standings' },
      model: 'claude-haiku-5-5',
    };

    const id = await saveImportReading(db, input);
    expect(await saveImportReading(db, { ...input, reading: { kind: 'other' } })).toBe(id);
    expect(await findReadingByFingerprint(db, pool.id, 'abc')).toBe(id);
    expect(await findReadingByFingerprint(db, other.id, 'abc')).toBeNull();

    const second = await saveImportReading(db, { ...input, fingerprint: 'def' });
    const listed = await listImportReadings(db, pool.id);
    expect(listed.map((row) => row.id)).toEqual([id, second]);
    expect(listed[0]?.reading).toEqual({ kind: 'standings' });

    expect(await findImportReading(db, other.id, id)).toBeNull();
    expect(await deleteImportReading(db, other.id, id)).toBe(false);
    expect(await deleteImportReading(db, pool.id, id)).toBe(true);
    expect(await findImportReading(db, pool.id, id)).toBeNull();
  });
});
