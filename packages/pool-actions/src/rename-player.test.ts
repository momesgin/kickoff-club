import { findMemberName, schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ActionError, applyChange, proposeRenamePlayer } from './index.ts';

import type { ActionContext } from './index.ts';
import type { DatabaseConnection } from '@kickoff/db';

describe('renaming an imported player', () => {
  let connection: DatabaseConnection;
  let as: (userId: string) => ActionContext;
  let ids: { pool: string; ana: string; cleo: string; dev: string; eve: string };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const make = fixtures(db);
    const round = await make.round(1);
    const ana = await make.user('Ana');
    const cleo = await make.user('Cleo');
    const pool = await make.pool(round.seasonId, ana.id);
    await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
    const dev = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const eve = await make.membership({ poolId: pool.id, placeholderName: 'Eve' });
    ids = { pool: pool.id, ana: ana.id, cleo: cleo.id, dev: dev.id, eve: eve.id };
    as = (userId) => ({ db, userId, now: () => new Date('2026-08-27T12:00:00Z') });
  });

  afterAll(async () => {
    await connection.close();
  });

  const nameOf = (membershipId: string) => findMemberName(connection.db, ids.pool, membershipId);

  it('proposes a rename and writes nothing', async () => {
    const proposal = await proposeRenamePlayer(as(ids.ana), ids.pool, {
      player: 'dev',
      newName: '  Devon   Hart ',
    });

    expect(proposal).toEqual({
      change: { kind: 'rename_player', membershipId: ids.dev, from: 'Dev', to: 'Devon Hart' },
      summary: 'Rename Dev to Devon Hart',
      rows: [{ label: 'Name', before: 'Dev', after: 'Devon Hart' }],
    });
    expect(await nameOf(ids.dev)).toBe('Dev');
  });

  it('refuses a player who is not imported, and the same name', async () => {
    const ana = as(ids.ana);
    await expect(
      proposeRenamePlayer(ana, ids.pool, { player: 'Ana', newName: 'Anna' }),
    ).rejects.toThrow(new ActionError('No imported player is called Ana.'));
    await expect(
      proposeRenamePlayer(ana, ids.pool, { player: 'Eve', newName: 'Eve' }),
    ).rejects.toThrow('already has that name');
  });

  it('applies an approved change, and Undo puts it back', async () => {
    const change = { kind: 'rename_player', membershipId: ids.eve, from: 'Eve', to: 'Evie' };

    const applied = await applyChange(as(ids.ana), ids.pool, change);
    expect(await nameOf(ids.eve)).toBe('Evie');
    expect(applied.activity).toEqual({ kind: 'placeholder_renamed', from: 'Eve', to: 'Evie' });

    const undone = await applyChange(as(ids.ana), ids.pool, applied.undo);
    expect(await nameOf(ids.eve)).toBe('Eve');
    expect(undone.activity).toEqual({ kind: 'placeholder_renamed', from: 'Evie', to: 'Eve' });
  });

  it('refuses a change made stale by a newer edit', async () => {
    const stale = { kind: 'rename_player', membershipId: ids.eve, from: 'Eva', to: 'Evie' };

    await expect(applyChange(as(ids.ana), ids.pool, stale)).rejects.toThrow(
      new ActionError('That player has changed in the meantime.'),
    );
    expect(await nameOf(ids.eve)).toBe('Eve');
  });

  it('refuses a co-admin, and a change that is not valid', async () => {
    const change = { kind: 'rename_player', membershipId: ids.eve, from: 'Eve', to: 'Evie' };

    await expect(applyChange(as(ids.cleo), ids.pool, change)).rejects.toThrow(
      'Only the league’s admin can rename a player.',
    );
    await expect(
      applyChange(as(ids.ana), ids.pool, { ...change, kind: 'delete_pool' }),
    ).rejects.toThrow(new ActionError('That change is not valid.'));
    expect(await nameOf(ids.eve)).toBe('Eve');
  });

  it('refuses any change once the league’s season is over (#412)', async () => {
    const { db } = connection;
    const make = fixtures(db);
    // A season whose only match is played and whose round is locked.
    const playedAt = new Date('2027-05-23T15:00:00Z');
    const first = await make.round(37);
    const [last] = await db
      .insert(schema.rounds)
      .values({ seasonId: first.seasonId, number: 38, lockedAt: playedAt })
      .returning();
    if (!last) throw new Error('inserted');
    await make.match({ roundId: last.id, kickoffAt: playedAt, status: 'finished' });
    const pool = await make.pool(first.seasonId, ids.ana);
    await make.membership({ poolId: pool.id, userId: ids.ana, role: 'admin' });
    const kai = await make.membership({ poolId: pool.id, placeholderName: 'Kai' });
    const finished = new ActionError('This league’s season is over, so it can’t be changed.');

    await expect(
      proposeRenamePlayer(as(ids.ana), pool.id, { player: 'Kai', newName: 'Kai Lee' }),
    ).rejects.toThrow(finished);
    const change = { kind: 'rename_player', membershipId: kai.id, from: 'Kai', to: 'Kai Lee' };
    await expect(applyChange(as(ids.ana), pool.id, change)).rejects.toThrow(finished);
    expect(await findMemberName(db, pool.id, kai.id)).toBe('Kai');
  });
});
