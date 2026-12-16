import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { listActiveMembers } from './members.ts';

import type { DatabaseConnection } from '../database.ts';

describe('listActiveMembers', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUpPool = async () => {
    const round = await make.round();
    const admin = await make.user('Mo');
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return { pool, admin };
  };

  it('lists active players by display name, placeholders included', async () => {
    const { pool } = await setUpPool();
    const amir = await make.user('amir d');
    await make.membership({ poolId: pool.id, userId: amir.id });
    await make.membership({ poolId: pool.id, placeholderName: 'Kaveh' });

    const members = await listActiveMembers(connection.db, pool.id);

    expect(members.map((m) => m.displayName)).toEqual(['amir d', 'Kaveh', 'Mo']);
    expect(members.find((m) => m.displayName === 'Kaveh')).toMatchObject({
      isPlaceholder: true,
      userId: null,
    });
    expect(members.find((m) => m.displayName === 'Mo')?.role).toBe('admin');
  });

  it('leaves out pending and former members', async () => {
    const { pool } = await setUpPool();
    const waiting = await make.user('Waiting');
    const gone = await make.user('Gone');
    await make.membership({ poolId: pool.id, userId: waiting.id, status: 'pending' });
    await make.membership({ poolId: pool.id, userId: gone.id, status: 'left' });

    const members = await listActiveMembers(connection.db, pool.id);

    expect(members.map((m) => m.displayName)).toEqual(['Mo']);
  });

  it('can keep only players with starting points (#449)', async () => {
    const { pool } = await setUpPool();
    await make.membership({ poolId: pool.id, placeholderName: 'Kaveh', startingPoints: 12 });

    const members = await listActiveMembers(connection.db, pool.id, { withStartingPoints: true });

    expect(members.map((m) => [m.displayName, m.startingPoints])).toEqual([['Kaveh', 12]]);
  });
});
