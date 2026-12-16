// @vitest-environment node
import { findMemberName } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { approveChange } from './approve.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { ActionContext } from '@kickoff/pool-actions';

describe('approveChange', () => {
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
    const round = await make.round();
    const ana = await make.user('Ana');
    const cleo = await make.user('Cleo');
    const pool = await make.pool(round.seasonId, ana.id);
    await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
    const dev = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const as = (userId: string): ActionContext => ({
      db: connection.db,
      userId,
      now: () => new Date('2026-12-14T09:00:00Z'),
    });
    const rename = (from: string, to: string) => ({
      kind: 'rename_player',
      membershipId: dev.id,
      from,
      to,
    });
    const nameOfDev = () => findMemberName(connection.db, pool.id, dev.id);
    return { pool, ana, cleo, as, rename, nameOfDev };
  };

  it('makes an approved change, and Undo puts it back', async () => {
    const { pool, ana, as, rename, nameOfDev } = await setUp();

    const approved = await approveChange(as(ana.id), pool.id, rename('Dev', 'Devon'));
    expect(approved).toEqual({
      ok: true,
      undo: rename('Devon', 'Dev'),
      activity: { kind: 'placeholder_renamed', from: 'Dev', to: 'Devon' },
    });
    expect(await nameOfDev()).toBe('Devon');

    if (!approved.ok) throw new Error('Approve failed.');
    const undone = await approveChange(as(ana.id), pool.id, approved.undo);
    expect(undone).toMatchObject({ ok: true, undo: rename('Dev', 'Devon') });
    expect(await nameOfDev()).toBe('Dev');
  });

  it('says why when the admin can’t make the change, and writes nothing', async () => {
    const { pool, ana, cleo, as, rename, nameOfDev } = await setUp();

    expect(await approveChange(as(cleo.id), pool.id, rename('Dev', 'Devon'))).toEqual({
      ok: false,
      message: 'Only the league’s admin can rename a player.',
    });
    expect(await approveChange(as(ana.id), pool.id, rename('Devo', 'Devon'))).toEqual({
      ok: false,
      message: 'That player has changed in the meantime.',
    });
    expect(await approveChange(as(ana.id), pool.id, { kind: 'delete_pool' })).toEqual({
      ok: false,
      message: 'That change is not valid.',
    });
    expect(await nameOfDev()).toBe('Dev');
  });
});
