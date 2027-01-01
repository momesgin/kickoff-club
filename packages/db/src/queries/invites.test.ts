import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { poolRules } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findPoolInvite, isPoolInviteCode } from './invites.ts';
import { savePoolLogo } from './pool-logos.ts';

import type { DatabaseConnection } from '../database.ts';

describe('findPoolInvite', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const poolWithAdmin = async () => {
    const round = await make.round();
    const admin = await make.user('Dan P');
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return pool;
  };

  it('describes the pool behind the code', async () => {
    const pool = await poolWithAdmin();
    await make.membership({ poolId: pool.id, userId: (await make.user()).id });
    await make.membership({ poolId: pool.id, placeholderName: 'Imported Ira' });

    await expect(findPoolInvite(connection.db, pool.inviteCode)).resolves.toEqual({
      poolId: pool.id,
      poolName: 'Friday Five-a-side',
      adminName: 'Dan P',
      playerCount: 3,
      competitionName: 'Test League',
      seasonName: '2026/27',
      roundLabel: 'Matchweek',
      startsFromRound: null,
      pickStyle: 'home_away',
      pointsPerCorrectPick: 1,
      prizeNote: null,
      competitionSlug: expect.any(String) as string,
      logoVersion: null,
      seasonOver: false,
      isPublic: false,
      needsApproval: false,
    });
  });

  it('says which round the league starts with (#661)', async () => {
    const pool = await poolWithAdmin();
    const [start] = await connection.db
      .insert(rounds)
      .values({ seasonId: pool.seasonId, number: 24 })
      .returning();
    if (!start) throw new Error('round not created');
    await connection.db
      .update(poolRules)
      .set({ startsFromRoundId: start.id })
      .where(eq(poolRules.poolId, pool.id));

    await expect(findPoolInvite(connection.db, pool.inviteCode)).resolves.toMatchObject({
      startsFromRound: 24,
    });
  });

  it('gives the version of an uploaded pool logo', async () => {
    const round = await make.round();
    const admin = await make.user();
    const pool = await make.pool(round.seasonId, admin.id);
    const now = new Date('2026-12-12T04:00:00Z');
    await savePoolLogo(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      image: new Uint8Array([137, 80, 78, 71]),
      contentType: 'image/png',
      now,
    });

    await expect(findPoolInvite(connection.db, pool.inviteCode)).resolves.toMatchObject({
      logoVersion: String(now.getTime()),
    });
  });

  it('counts only active players and names only an active admin', async () => {
    const round = await make.round();
    const former = await make.user('Former admin');
    const pool = await make.pool(round.seasonId, former.id);
    await make.membership({ poolId: pool.id, userId: former.id, role: 'admin', status: 'left' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id, status: 'pending' });

    const invite = await findPoolInvite(connection.db, pool.inviteCode);

    expect(invite).toMatchObject({ adminName: null, playerCount: 0 });
  });

  it('returns null for an unknown or rotated code', async () => {
    await poolWithAdmin();

    await expect(findPoolInvite(connection.db, 'no-such-code')).resolves.toBeNull();
  });
});

describe('isPoolInviteCode', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('says yes only to the pool’s own code', async () => {
    const round = await make.round();
    const admin = await make.user();
    const pool = await make.pool(round.seasonId, admin.id);
    const other = await make.pool(round.seasonId, admin.id);

    await expect(isPoolInviteCode(connection.db, pool.id, pool.inviteCode)).resolves.toBe(true);
    await expect(isPoolInviteCode(connection.db, pool.id, other.inviteCode)).resolves.toBe(false);
    await expect(isPoolInviteCode(connection.db, pool.id, 'no-such-code')).resolves.toBe(false);
  });
});
