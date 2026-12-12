// @vitest-environment node
import { listImportReadings, monthlyAiSpend } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CSV_MODEL, readCsv } from './csv.ts';

import type { DatabaseConnection } from '@kickoff/db';

const now = new Date('2026-12-10T12:00:00Z');
const bytes = (text: string) => new TextEncoder().encode(text);
const context = {
  teams: [
    { id: 'ars', name: 'Arsenal FC', shortName: 'Arsenal', code: 'ARS' },
    { id: 'che', name: 'Chelsea FC', shortName: 'Chelsea', code: 'CHE' },
  ],
  matches: [
    { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che' },
    { id: 'm2', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars' },
  ],
};

describe('readCsv (#45)', () => {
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
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    return {
      deps: { db: connection.db, now },
      input: { poolId: pool.id, userId: user.id, context },
    };
  };

  it('saves a picks grid per round, once, and spends nothing', async () => {
    const { deps, input } = await setUp();
    const data = bytes('Name,Arsenal v Chelsea,Chelsea v Arsenal\nKim,Home,Draw\nSal,Away,Home\n');
    expect(await readCsv(deps, { ...input, data })).toEqual({
      status: 'read',
      grids: 2,
      players: 2,
    });
    expect(await readCsv(deps, { ...input, data })).toEqual({ status: 'duplicate' });

    const saved = await listImportReadings(connection.db, input.poolId);
    expect(saved).toHaveLength(2);
    expect(saved.map((row) => row.model)).toEqual([CSV_MODEL, CSV_MODEL]);
    expect((await monthlyAiSpend(connection.db, input.poolId, now)).pool).toBe(0);
  });

  it.each([
    [new Uint8Array(256 * 1024 + 1), 'over 256 KB'],
    [new Uint8Array([0xff, 0xfe, 0x00]), 'export it from the sheet as CSV'],
    [bytes('Email,Arsenal v Chelsea\na@b.c,Home'), 'column headed “Name”'],
  ])('explains a file it can’t use', async (data, message) => {
    const { deps, input } = await setUp();
    const outcome = await readCsv(deps, { ...input, data });
    expect(outcome.status).toBe('error');
    if (outcome.status === 'error')
      expect(outcome.message.toLowerCase()).toContain(message.toLowerCase());
    expect(await listImportReadings(connection.db, input.poolId)).toHaveLength(0);
  });
});
