// @vitest-environment node
import { listImportReadings, monthlyAiSpend } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { CSV_MODEL_ID, readingCost, ScreenshotReadError } from '@kickoff/import';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MOST_PER_CSV } from './budget.ts';
import { isCsvReading, readCsv } from './csv.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { CsvSheet, CsvSheetReader } from '@kickoff/import';

const now = new Date('2026-12-10T12:00:00Z');
const bytes = (text: string) => new TextEncoder().encode(text);
const caps = { perPool: 10 * MOST_PER_CSV, total: 100 * MOST_PER_CSV };
const usage = { inputTokens: 400, outputTokens: 100 };
const context = {
  teams: [
    { id: 'ars', name: 'Arsenal FC', shortName: 'Arsenal', code: 'ARS' },
    { id: 'che', name: 'Chelsea FC', shortName: 'Chelsea', code: 'CHE' },
  ],
  matches: [
    { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che', winner: null },
    { id: 'm2', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars', winner: null },
  ],
};
const sheet: CsvSheet = {
  kind: 'picks',
  matches: [
    { home: 'Arsenal', away: 'Chelsea' },
    { home: 'Chelsea', away: 'Arsenal' },
  ],
  players: [
    { name: 'Kim', picks: ['H', 'D'] },
    { name: 'Sal', picks: ['A', 'H'] },
  ],
  standings: [],
  doubts: [],
};

/** A file in one of the layouts people keep: a row per pick. */
const text = 'Player,Week,,Match,Pick\nKim,1,,ARS-CHE,ARS\nKim,2,,CHE-ARS,draw\n';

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

  const setUp = async (read: CsvSheetReader['read']) => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    return {
      deps: { db: connection.db, reader: { read }, caps, now },
      input: { poolId: pool.id, userId: user.id, context },
    };
  };

  it('has the file read, saves a picks grid per round once, and counts what it cost', async () => {
    const read = vi.fn(() => Promise.resolve({ sheet, model: CSV_MODEL_ID, usage }));
    const { deps, input } = await setUp(read);
    const data = bytes(text);
    expect(await readCsv(deps, { ...input, data })).toEqual({
      status: 'read',
      kind: 'picks',
      readings: 2,
      players: 2,
    });
    expect(await readCsv(deps, { ...input, data })).toEqual({ status: 'duplicate' });

    // The reader got the text once, without the empty column.
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(
      'Player,Week,Match,Pick\nKim,1,ARS-CHE,ARS\nKim,2,CHE-ARS,draw',
    );

    const saved = await listImportReadings(connection.db, input.poolId);
    expect(saved).toHaveLength(2);
    expect(saved.map((row) => row.model)).toEqual([CSV_MODEL_ID, CSV_MODEL_ID]);
    expect(saved.every((row) => isCsvReading(row.fingerprint))).toBe(true);
    expect((await monthlyAiSpend(connection.db, input.poolId, now)).pool).toBe(
      readingCost(CSV_MODEL_ID, usage),
    );
  });

  it.each([
    [new Uint8Array(100 * 1024 + 1), 'over 100 KB'],
    [new Uint8Array([0xff, 0xfe, 0x00]), 'export it from the sheet as CSV'],
    [bytes('\n\n'), 'empty'],
  ])('explains a file it can’t use, without calling the reader', async (data, message) => {
    const read = vi.fn();
    const { deps, input } = await setUp(read);
    const outcome = await readCsv(deps, { ...input, data });
    expect(outcome.status).toBe('error');
    if (outcome.status === 'error')
      expect(outcome.message.toLowerCase()).toContain(message.toLowerCase());
    expect(read).not.toHaveBeenCalled();
  });

  it('saves a table of names and points as one reading (#444)', async () => {
    const table: CsvSheet = {
      kind: 'standings',
      matches: [],
      players: [],
      standings: [
        { name: 'Kim', points: 20 },
        { name: 'Sal', points: 14 },
      ],
      doubts: [],
    };
    const { deps, input } = await setUp(() =>
      Promise.resolve({ sheet: table, model: CSV_MODEL_ID, usage }),
    );
    expect(
      await readCsv(deps, { ...input, data: bytes('Rank,Name,Points\n1,Kim,20\n2,Sal,14') }),
    ).toEqual({ status: 'read', kind: 'table', readings: 1, players: 2 });
    const [saved] = await listImportReadings(connection.db, input.poolId);
    expect(saved?.reading).toMatchObject({
      kind: 'standings',
      standings: [
        { name: 'Kim', points: 20, won: null, lost: null },
        { name: 'Sal', points: 14, won: null, lost: null },
      ],
    });
  });

  it('says so when the file isn’t a list of picks or a table, and saves nothing', async () => {
    const other: CsvSheet = {
      kind: 'other',
      matches: [],
      players: [],
      standings: [],
      doubts: [],
    };
    const { deps, input } = await setUp(() =>
      Promise.resolve({ sheet: other, model: CSV_MODEL_ID, usage }),
    );
    expect(await readCsv(deps, { ...input, data: bytes('Date,Note\n1 Dec,Paid') })).toEqual({
      status: 'error',
      message: 'This file doesn’t look like a list of picks or a table.',
    });
    expect(await listImportReadings(connection.db, input.poolId)).toHaveLength(0);
  });

  it('keeps the booking and saves nothing when the reader fails', async () => {
    const { deps, input } = await setUp(() => Promise.reject(new ScreenshotReadError('too-long')));
    const outcome = await readCsv(deps, { ...input, data: bytes(text) });
    expect(outcome).toEqual({
      status: 'error',
      message: 'This file has too many picks to read at once. Split it into smaller files.',
    });
    expect(await listImportReadings(connection.db, input.poolId)).toHaveLength(0);
    expect((await monthlyAiSpend(connection.db, input.poolId, now)).pool).toBe(MOST_PER_CSV);
  });

  it('stops before the call when the league has used its money for the month', async () => {
    const read = vi.fn();
    const { deps, input } = await setUp(read);
    const tight = { ...deps, caps: { perPool: MOST_PER_CSV - 1, total: caps.total } };
    expect(await readCsv(tight, { ...input, data: bytes(text) })).toEqual({
      status: 'error',
      message: 'This league has used its reading for this month.',
    });
    expect(read).not.toHaveBeenCalled();
  });
});
