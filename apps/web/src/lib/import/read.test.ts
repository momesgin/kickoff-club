// @vitest-environment node
import { listImportReadings, monthlyAiSpend } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { ScreenshotReadError } from '@kickoff/import';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MOST_PER_READING } from './budget.ts';
import { readScreenshot } from './read.ts';
import { sampleTable } from './testing.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { ScreenshotReader } from '@kickoff/import';

const now = new Date('2026-12-10T12:00:00Z');
const png = (marker: number) =>
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, marker]);
const caps = { perPool: 10 * MOST_PER_READING, total: 100 * MOST_PER_READING };

describe('readScreenshot', () => {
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
    const read = vi.fn<ScreenshotReader['read']>().mockResolvedValue({
      screenshot: sampleTable(),
      model: 'claude-haiku-5-5',
      usage: { inputTokens: 2000, outputTokens: 500 },
    });
    const deps = { db: connection.db, reader: { read }, caps, now };
    return { deps, read, input: { poolId: pool.id, userId: user.id } };
  };

  it('reads a screenshot once, saves the reading and books what it cost', async () => {
    const { deps, read, input } = await setUp();
    const first = await readScreenshot(deps, { ...input, data: png(1) });
    expect(first).toMatchObject({ status: 'read', reading: { title: 'Table · 2 players' } });
    expect(read).toHaveBeenCalledWith({ data: png(1), mediaType: 'image/png' });

    // 2000 × 10 + 500 × 50 millionths of a cent.
    expect((await monthlyAiSpend(deps.db, input.poolId, now)).pool).toBe(45_000);

    const again = await readScreenshot(deps, { ...input, data: png(1) });
    expect(again).toEqual({
      status: 'duplicate',
      reading: first.status === 'read' && first.reading,
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(await listImportReadings(deps.db, input.poolId)).toHaveLength(1);
  });

  it('refuses what is not a JPEG or PNG, or is too big, without calling the reader', async () => {
    const { deps, read, input } = await setUp();
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38]);
    expect(await readScreenshot(deps, { ...input, data: gif })).toMatchObject({ status: 'error' });
    const huge = new Uint8Array(3_600_000);
    huge.set(png(0));
    expect(await readScreenshot(deps, { ...input, data: huge })).toMatchObject({
      status: 'error',
      message: expect.stringContaining('3.5 MB') as string,
    });
    expect(read).not.toHaveBeenCalled();
  });

  it('stops at the league’s monthly cap', async () => {
    const { deps, read, input } = await setUp();
    const tight = { ...deps, caps: { perPool: MOST_PER_READING, total: caps.total } };
    // Each reading books the most it could cost, then settles to far less.
    expect((await readScreenshot(tight, { ...input, data: png(1) })).status).toBe('read');
    expect(await readScreenshot(tight, { ...input, data: png(2) })).toEqual({
      status: 'error',
      message: 'This league has used its screenshot reading for this month.',
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('keeps the booking and saves nothing when the reader fails', async () => {
    const { deps, read, input } = await setUp();
    read.mockRejectedValueOnce(new ScreenshotReadError('declined'));
    expect(await readScreenshot(deps, { ...input, data: png(3) })).toMatchObject({
      status: 'error',
    });
    expect((await monthlyAiSpend(deps.db, input.poolId, now)).pool).toBe(MOST_PER_READING);
    expect(await listImportReadings(deps.db, input.poolId)).toHaveLength(0);

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    read.mockRejectedValueOnce(new TypeError('fetch failed for https://secret'));
    expect(await readScreenshot(deps, { ...input, data: png(4) })).toMatchObject({
      status: 'error',
      message: 'Something went wrong reading this one. Try it again in a minute.',
    });
    expect(log).toHaveBeenCalledWith('Reading a screenshot failed:', 'TypeError');
    log.mockRestore();
  });
});
