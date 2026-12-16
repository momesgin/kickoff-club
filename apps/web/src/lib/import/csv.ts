import {
  consumeRequestLimit,
  findReadingByFingerprint,
  reserveAiSpend,
  saveImportReading,
  settleAiSpend,
  type Database,
  type ImportContext,
  type SpendCaps,
} from '@kickoff/db';
import {
  CSV_LIMITS,
  imageFingerprint,
  parseCsv,
  readingCost,
  ScreenshotReadError,
  sheetToReadings,
  tidyCsv,
} from '@kickoff/import';

import { MOST_PER_CSV } from './budget.ts';
import { READ_LIMIT } from './read.ts';

import type { CsvSheetReader } from '@kickoff/import';

export type CsvOutcome =
  | {
      readonly status: 'read';
      /** A standings table, or picks grids (one per round). */
      readonly kind: 'table' | 'picks';
      readonly readings: number;
      readonly players: number;
    }
  /** The same file was added before. */
  | { readonly status: 'duplicate' }
  | { readonly status: 'error'; readonly message: string };

const error = (message: string): CsvOutcome => ({ status: 'error', message });

/** Whether a saved reading came from a CSV file, from its fingerprint. */
export const isCsvReading = (fingerprint: string): boolean => fingerprint.startsWith('csv:');

export interface CsvDeps {
  readonly db: Database;
  readonly reader: CsvSheetReader;
  readonly caps: SpendCaps;
  readonly now: Date;
}

export interface CsvInput {
  readonly poolId: string;
  readonly userId: string;
  readonly data: Uint8Array;
  readonly context: Pick<ImportContext, 'teams' | 'matches'>;
}

const readError = (cause: unknown): CsvOutcome => {
  if (cause instanceof ScreenshotReadError && cause.reason === 'too-long') {
    return error('This file has too many picks to read at once. Split it into smaller files.');
  }
  if (cause instanceof ScreenshotReadError) {
    return error('This file couldn’t be read. Try exporting it from the sheet again.');
  }
  // Log the kind only: the message could quote the request.
  console.error('Reading a CSV failed:', cause instanceof Error ? cause.name : 'unknown');
  return error('Something went wrong reading this file. Try it again in a minute.');
};

/**
 * Reads an uploaded CSV of picks or a table for a pool's history import (#45, #444), whatever its
 * layout. Claude reads its text into one shape, and a table or one picks grid per round is saved,
 * as if each were a screenshot, so the review places, checks and saves them the same way. In order, the cheap
 * checks first: size, text, rows and columns, whether it was added before, the daily limit, then
 * the monthly spend caps, booked before the paid call. The caller has checked that the user is
 * the pool's admin.
 */
export const readCsv = async (
  { db, reader, caps, now }: CsvDeps,
  { poolId, userId, data, context }: CsvInput,
): Promise<CsvOutcome> => {
  if (data.byteLength > CSV_LIMITS.bytes) {
    return error('This file is over 100 KB. Remove the columns you don’t need and try again.');
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return error('This file couldn’t be read. Export it from the sheet as CSV (UTF-8).');
  }
  const rows = parseCsv(text);
  if (rows.length === 0) return error('This file is empty.');
  if (rows.length > CSV_LIMITS.rows + 1) {
    return error(`This file has more than ${String(CSV_LIMITS.rows)} rows.`);
  }
  if (rows.some((row) => row.length > CSV_LIMITS.columns)) {
    return error(`This file has more than ${String(CSV_LIMITS.columns)} columns.`);
  }

  const fingerprint = `csv:${imageFingerprint(data)}`;
  if (await findReadingByFingerprint(db, poolId, `${fingerprint}:0`)) {
    return { status: 'duplicate' };
  }
  if (!(await consumeRequestLimit(db, `import-read:${poolId}`, READ_LIMIT, now))) {
    return error('That’s a lot of files for one day. Try again tomorrow.');
  }
  const booked = await reserveAiSpend(db, {
    poolId,
    purpose: 'csv-import',
    upTo: MOST_PER_CSV,
    caps,
    now,
  });
  if (booked.status === 'over-cap') {
    return error(
      booked.cap === 'pool'
        ? 'This league has used its reading for this month.'
        : 'Reading files is paused until next month.',
    );
  }

  let result;
  try {
    result = await reader.read(tidyCsv(rows));
  } catch (cause) {
    // The booking stays: a failed call may still have been charged.
    return readError(cause);
  }
  await settleAiSpend(db, booked.id, readingCost(result.model, result.usage));

  const read = sheetToReadings(result.sheet, context);
  if (!read.ok) return error(read.error);
  for (const [index, reading] of read.readings.entries()) {
    await saveImportReading(db, {
      poolId,
      uploadedBy: userId,
      fingerprint: `${fingerprint}:${String(index)}`,
      reading,
      model: result.model,
    });
  }
  const [first] = read.readings;
  return {
    status: 'read',
    kind: first?.kind === 'standings' ? 'table' : 'picks',
    readings: read.readings.length,
    players: first?.kind === 'standings' ? first.standings.length : (first?.picks.length ?? 0),
  };
};
