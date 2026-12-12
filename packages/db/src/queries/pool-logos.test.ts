import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MAX_POOL_LOGO_BYTES, poolLogos } from '../schema/pool-logos.ts';
import { pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findPoolLogo, findPoolLogoVersion, removePoolLogo, savePoolLogo } from './pool-logos.ts';
import { listPoolSummaries } from './pools.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-12T12:00:00Z');
const later = new Date('2026-12-12T13:00:00Z');
const png = (byte: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, byte]);

describe('pool logo queries', () => {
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
    const round = await make.round(1);
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return { pool, admin };
  };

  it('has no logo until the admin uploads one', async () => {
    const { pool } = await setUp();
    await expect(findPoolLogo(connection.db, pool.id)).resolves.toBeNull();
    await expect(findPoolLogoVersion(connection.db, pool.id)).resolves.toBeNull();
  });

  it('saves a logo, then replaces it with a new version', async () => {
    const { pool, admin } = await setUp();
    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: png(1),
      contentType: 'image/png',
      now,
    });
    await expect(findPoolLogo(connection.db, pool.id)).resolves.toEqual({
      image: png(1),
      contentType: 'image/png',
      version: String(now.getTime()),
    });

    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: png(2),
      contentType: 'image/webp',
      now: later,
    });
    const logo = await findPoolLogo(connection.db, pool.id);
    expect(logo).toEqual({
      image: png(2),
      contentType: 'image/webp',
      version: String(later.getTime()),
    });
    await expect(findPoolLogoVersion(connection.db, pool.id)).resolves.toBe(
      String(later.getTime()),
    );
  });

  it("shows the logo's version in the player's pool list", async () => {
    const { pool, admin } = await setUp();
    const before = await listPoolSummaries(connection.db, admin.id);
    expect(before.find((row) => row.poolId === pool.id)?.logoVersion).toBeNull();
    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: png(3),
      contentType: 'image/png',
      now,
    });
    const after = await listPoolSummaries(connection.db, admin.id);
    expect(after.find((row) => row.poolId === pool.id)?.logoVersion).toBe(String(now.getTime()));
  });

  it('takes the logo off, so the pool shows its default again', async () => {
    const { pool, admin } = await setUp();
    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: png(4),
      contentType: 'image/png',
      now,
    });
    await removePoolLogo(connection.db, pool.id);
    await expect(findPoolLogo(connection.db, pool.id)).resolves.toBeNull();
  });

  it('deletes the logo with the pool', async () => {
    const { pool, admin } = await setUp();
    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: png(5),
      contentType: 'image/png',
      now,
    });
    await connection.db.delete(pools).where(eq(pools.id, pool.id));
    const left = await connection.db.select().from(poolLogos).where(eq(poolLogos.poolId, pool.id));
    expect(left).toEqual([]);
  });

  it('refuses an image that is too big or of another type', async () => {
    const { pool, admin } = await setUp();
    const base = { poolId: pool.id, uploadedBy: admin.id, now };
    await expect(
      savePoolLogo(connection.db, {
        ...base,
        image: new Uint8Array(MAX_POOL_LOGO_BYTES + 1),
        contentType: 'image/png',
      }),
    ).rejects.toThrow();
    await expect(
      savePoolLogo(connection.db, {
        ...base,
        image: png(6),
        contentType: 'image/svg+xml' as 'image/png',
      }),
    ).rejects.toThrow();
  });
});
