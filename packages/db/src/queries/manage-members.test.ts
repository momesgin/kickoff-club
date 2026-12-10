import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { handOverAdmin, listPoolMembers, removeMember, setCoAdmin } from './manage-members.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');

describe('manage members queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setup = async () => {
    const round = await make.round();
    const [admin, kim, lee] = [
      await make.user('Admin'),
      await make.user('Kim'),
      await make.user('Lee'),
    ];
    const pool = await make.pool(round.seasonId, admin.id);
    const rows = {
      admin: await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' }),
      kim: await make.membership({ poolId: pool.id, userId: kim.id }),
      lee: await make.membership({ poolId: pool.id, userId: lee.id }),
      imported: await make.membership({ poolId: pool.id, placeholderName: 'Ali F' }),
    };
    await make.membership({
      poolId: pool.id,
      userId: (await make.user('Asking')).id,
      status: 'pending',
    });
    return { pool, round, admin, rows };
  };

  const roleOf = async (id: string) => {
    const [row] = await connection.db
      .select({ role: memberships.role, status: memberships.status })
      .from(memberships)
      .where(eq(memberships.id, id));
    return row;
  };

  it('lists members with their latest points, people who left last, requests not at all', async () => {
    const { pool, round, rows } = await setup();
    await connection.db.insert(roundStandings).values({
      poolId: pool.id,
      roundId: round.id,
      membershipId: rows.kim.id,
      roundPoints: 7,
      correct: 7,
      wrong: 3,
      missed: 0,
      totalPoints: 7,
      rank: 1,
    });
    await removeMember(connection.db, {
      poolId: pool.id,
      membershipId: rows.lee.id,
      by: 'admin',
      now,
    });

    const members = await listPoolMembers(connection.db, pool.id);
    expect(members.map(({ name, status, totalPoints }) => [name, status, totalPoints])).toEqual([
      ['Admin', 'active', 0],
      ['Ali F', 'active', 0],
      ['Kim', 'active', 7],
      ['Lee', 'left', 0],
    ]);
  });

  it('makes and unmakes co-admins, never touching the admin or a placeholder', async () => {
    const { pool, rows } = await setup();
    const set = (membershipId: string, coAdmin: boolean) =>
      setCoAdmin(connection.db, { poolId: pool.id, membershipId, coAdmin, now });

    expect(await set(rows.kim.id, true)).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'co_admin', status: 'active' });
    expect(await set(rows.kim.id, false)).toBe(true);
    expect(await set(rows.admin.id, true)).toBe(false);
    expect(await set(rows.imported.id, true)).toBe(false);
  });

  it('lets a co-admin remove players only, and nobody remove the admin', async () => {
    const { pool, rows } = await setup();
    await setCoAdmin(connection.db, {
      poolId: pool.id,
      membershipId: rows.kim.id,
      coAdmin: true,
      now,
    });
    const remove = (membershipId: string, by: 'admin' | 'co_admin') =>
      removeMember(connection.db, { poolId: pool.id, membershipId, by, now });

    expect(await remove(rows.kim.id, 'co_admin')).toBe(false);
    expect(await remove(rows.admin.id, 'admin')).toBe(false);
    expect(await remove(rows.lee.id, 'co_admin')).toBe(true);
    expect(await roleOf(rows.lee.id)).toEqual({ role: 'player', status: 'left' });
    expect(await remove(rows.kim.id, 'admin')).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'player', status: 'left' });
  });

  it('hands the pool to another player and keeps the old admin as co-admin', async () => {
    const { pool, admin, rows } = await setup();
    const handOver = (toMembershipId: string, fromUserId = admin.id) =>
      handOverAdmin(connection.db, { poolId: pool.id, fromUserId, toMembershipId, now });

    expect(await handOver(rows.imported.id)).toBe(false);
    expect(await handOver(rows.admin.id)).toBe(false);
    expect(await handOver(rows.lee.id, rows.kim.userId ?? '')).toBe(false);
    expect(await handOver(rows.kim.id)).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'admin', status: 'active' });
    expect(await roleOf(rows.admin.id)).toEqual({ role: 'co_admin', status: 'active' });
  });
});
