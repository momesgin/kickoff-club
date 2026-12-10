import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findPoolInvite } from './invites.ts';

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
      pickStyle: 'home_away',
      pointsPerCorrectPick: 1,
      prizeNote: null,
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
