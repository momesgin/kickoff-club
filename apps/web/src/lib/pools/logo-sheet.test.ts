// @vitest-environment node
import { monthlyAiSpend } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { ScreenshotReadError } from '@kickoff/import';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MOST_PER_LOGO_SHEET } from '../import/budget.ts';
import { findLogos, LOGO_SHEET_LIMIT } from './logo-sheet.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { LogoSheet, LogoSheetReader } from '@kickoff/import';

const now = new Date('2026-12-12T12:00:00Z');
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]);
const caps = { perPool: 10 * MOST_PER_LOGO_SHEET, total: 100 * MOST_PER_LOGO_SHEET };

const sheet = (logos: LogoSheet['logos']): LogoSheet => ({ kind: 'logos', logos, doubts: [] });
const box = { left: 100, top: 100, right: 300, bottom: 300 };

describe('findLogos', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async (found: LogoSheet = sheet([])) => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    const read = vi.fn<LogoSheetReader['read']>().mockResolvedValue({
      sheet: found,
      model: 'claude-haiku-5-5',
      usage: { inputTokens: 1500, outputTokens: 400 },
    });
    return { deps: { db: connection.db, reader: { read }, caps, now }, read, poolId: pool.id };
  };

  it('returns each logo’s box and name, and books what it cost', async () => {
    const { deps, read, poolId } = await setUp(
      sheet([
        { name: ' Arsenal ', named_by: 'printed', box },
        {
          name: 'Brighton',
          named_by: 'badge',
          box: { left: 400, top: 120, right: 380, bottom: 1040 },
        },
      ]),
    );

    const outcome = await findLogos(deps, { poolId, data: jpeg });

    expect(read).toHaveBeenCalledWith({ data: jpeg, mediaType: 'image/jpeg' });
    expect(outcome).toEqual({
      status: 'found',
      logos: [
        { name: 'Arsenal', fromBadge: false, box },
        // Flipped and overflowing sides are put back inside the image.
        {
          name: 'Brighton',
          fromBadge: true,
          box: { left: 380, top: 120, right: 400, bottom: 1000 },
        },
      ],
    });
    // 1500 × 10 + 400 × 50 millionths of a cent.
    expect((await monthlyAiSpend(deps.db, poolId, now)).pool).toBe(35_000);
  });

  it('drops boxes too small to cut out, and says so when nothing is left', async () => {
    const { deps, poolId } = await setUp(
      sheet([
        { name: 'Dot', named_by: 'printed', box: { left: 10, top: 10, right: 12, bottom: 12 } },
      ]),
    );
    expect(await findLogos(deps, { poolId, data: jpeg })).toMatchObject({
      status: 'error',
      message: expect.stringContaining('No team logos') as unknown,
    });
  });

  it('refuses what isn’t a JPEG or PNG without calling the reader', async () => {
    const { deps, read, poolId } = await setUp();
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38]);
    expect(await findLogos(deps, { poolId, data: gif })).toMatchObject({ status: 'error' });
    expect(read).not.toHaveBeenCalled();
  });

  it('stops at the monthly cap, before the call', async () => {
    const { deps, read, poolId } = await setUp();
    const tight = { ...deps, caps: { perPool: MOST_PER_LOGO_SHEET - 1, total: caps.total } };
    expect(await findLogos(tight, { poolId, data: jpeg })).toMatchObject({
      status: 'error',
      message: expect.stringContaining('used its image reading') as unknown,
    });
    expect(read).not.toHaveBeenCalled();
  });

  it('stops after the daily limit', async () => {
    const { deps, read, poolId } = await setUp(
      sheet([{ name: 'Arsenal', named_by: 'printed', box }]),
    );
    for (let i = 0; i < LOGO_SHEET_LIMIT.limit; i += 1)
      await findLogos(deps, { poolId, data: jpeg });
    expect(await findLogos(deps, { poolId, data: jpeg })).toMatchObject({ status: 'error' });
    expect(read).toHaveBeenCalledTimes(LOGO_SHEET_LIMIT.limit);
  });

  it('keeps the booking when the call fails', async () => {
    const { deps, read, poolId } = await setUp();
    read.mockRejectedValue(new ScreenshotReadError('declined'));
    expect(await findLogos(deps, { poolId, data: jpeg })).toMatchObject({ status: 'error' });
    expect((await monthlyAiSpend(deps.db, poolId, now)).pool).toBe(MOST_PER_LOGO_SHEET);
  });
});
