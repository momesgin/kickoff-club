import { findMemberName } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ToolError } from '../loop.ts';
import { NotPoolAdminError } from './pool.ts';
import { applyChange, ChangeError, createPoolWriteTools } from './write.ts';

import type { AgentTool } from '../loop.ts';
import type { Proposal } from './write.ts';
import type { DatabaseConnection } from '@kickoff/db';

const now = new Date('2026-08-27T12:00:00Z');

describe('write tools and applyChange (#377)', () => {
  let connection: DatabaseConnection;
  let ids: { pool: string; ana: string; cleo: string; dev: string; eve: string };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const make = fixtures(connection.db);
    const round = await make.round(1);
    const ana = await make.user('Ana');
    const cleo = await make.user('Cleo');
    const pool = await make.pool(round.seasonId, ana.id);
    await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
    const dev = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const eve = await make.membership({ poolId: pool.id, placeholderName: 'Eve' });
    ids = { pool: pool.id, ana: ana.id, cleo: cleo.id, dev: dev.id, eve: eve.id };
  });

  afterAll(async () => {
    await connection.close();
  });

  const nameOf = (membershipId: string) => findMemberName(connection.db, ids.pool, membershipId);

  const renameTool = async (proposals: Proposal[]): Promise<AgentTool> => {
    const tools = await createPoolWriteTools({
      db: connection.db,
      userId: ids.ana,
      poolId: ids.pool,
      propose: (proposal) => {
        proposals.push(proposal);
        return Promise.resolve();
      },
    });
    const [tool] = tools;
    if (!tool) throw new Error('No write tool.');
    return tool;
  };

  it('proposes a rename and writes nothing', async () => {
    const proposals: Proposal[] = [];
    const tool = await renameTool(proposals);

    const answer = await tool.run({ player: 'dev', newName: '  Devon   Hart ' });

    expect(JSON.parse(answer)).toEqual({
      proposed: 'Rename Dev to Devon Hart',
      note: 'Nothing has changed yet. The admin will approve or reject it.',
    });
    expect(proposals).toEqual([
      {
        change: { kind: 'rename_player', membershipId: ids.dev, from: 'Dev', to: 'Devon Hart' },
        summary: 'Rename Dev to Devon Hart',
        rows: [{ label: 'Name', before: 'Dev', after: 'Devon Hart' }],
      },
    ]);
    expect(await nameOf(ids.dev)).toBe('Dev');
  });

  it('tells the model when there is no such imported player', async () => {
    const tool = await renameTool([]);

    await expect(tool.run({ player: 'Ana', newName: 'Anna' })).rejects.toBeInstanceOf(ToolError);
    await expect(tool.run({ player: 'Eve', newName: 'Eve' })).rejects.toThrow(
      'already has that name',
    );
  });

  it('gives a co-admin no write tools, as the Members tab does', async () => {
    const tools = await createPoolWriteTools({
      db: connection.db,
      userId: ids.cleo,
      poolId: ids.pool,
      propose: () => Promise.resolve(),
    });
    expect(tools).toEqual([]);
  });

  it('applies an approved change, and Undo puts it back', async () => {
    const change = { kind: 'rename_player', membershipId: ids.eve, from: 'Eve', to: 'Evie' };

    const applied = await applyChange(connection.db, {
      poolId: ids.pool,
      userId: ids.ana,
      change,
      now,
    });
    expect(await nameOf(ids.eve)).toBe('Evie');
    expect(applied.activity).toEqual({ kind: 'placeholder_renamed', from: 'Eve', to: 'Evie' });

    const undone = await applyChange(connection.db, {
      poolId: ids.pool,
      userId: ids.ana,
      change: applied.undo,
      now,
    });
    expect(await nameOf(ids.eve)).toBe('Eve');
    expect(undone.activity).toEqual({ kind: 'placeholder_renamed', from: 'Evie', to: 'Eve' });
  });

  it('refuses a change made stale by a newer edit', async () => {
    const stale = { kind: 'rename_player', membershipId: ids.eve, from: 'Eva', to: 'Evie' };

    await expect(
      applyChange(connection.db, { poolId: ids.pool, userId: ids.ana, change: stale, now }),
    ).rejects.toThrow(new ChangeError('That player has changed in the meantime.'));
    expect(await nameOf(ids.eve)).toBe('Eve');
  });

  it('refuses a co-admin, and a change that is not valid', async () => {
    const change = { kind: 'rename_player', membershipId: ids.eve, from: 'Eve', to: 'Evie' };

    await expect(
      applyChange(connection.db, { poolId: ids.pool, userId: ids.cleo, change, now }),
    ).rejects.toBeInstanceOf(NotPoolAdminError);
    await expect(
      applyChange(connection.db, {
        poolId: ids.pool,
        userId: ids.ana,
        change: { ...change, kind: 'delete_pool' },
        now,
      }),
    ).rejects.toBeInstanceOf(ChangeError);
  });
});
