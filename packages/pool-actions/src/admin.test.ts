import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ActionError, poolMembers, requirePoolAdmin } from './index.ts';

import type { ActionContext } from './index.ts';
import type { DatabaseConnection } from '@kickoff/db';

describe('admin actions', () => {
  let connection: DatabaseConnection;
  let as: (userId: string) => ActionContext;
  let ids: { pool: string; ana: string; ben: string; cara: string };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const make = fixtures(db);
    const round = await make.round(1);
    const ana = await make.user('Ana');
    const ben = await make.user('Ben');
    const cara = await make.user('Cara');
    const pool = await make.pool(round.seasonId, ana.id);
    await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: ben.id, role: 'co_admin' });
    await make.membership({ poolId: pool.id, userId: cara.id });
    await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    ids = { pool: pool.id, ana: ana.id, ben: ben.id, cara: cara.id };
    as = (userId) => ({ db, userId, now: () => new Date('2026-08-27T12:00:00Z') });
  });

  afterAll(async () => {
    await connection.close();
  });

  it('knows who runs the league', async () => {
    expect(await requirePoolAdmin(as(ids.ana), ids.pool)).toBe('admin');
    expect(await requirePoolAdmin(as(ids.ben), ids.pool)).toBe('co_admin');
    await expect(requirePoolAdmin(as(ids.cara), ids.pool)).rejects.toThrow(ActionError);
  });

  it('lists members for admins only, imported ones marked', async () => {
    const members = await poolMembers(as(ids.ana), ids.pool);
    expect(members).toHaveLength(4);
    expect(members).toContainEqual(
      expect.objectContaining({ name: 'Dev', imported: true, left: false }),
    );
    await expect(poolMembers(as(ids.cara), ids.pool)).rejects.toThrow(ActionError);
  });
});
