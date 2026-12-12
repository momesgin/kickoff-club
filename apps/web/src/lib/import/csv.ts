import {
  consumeRequestLimit,
  findReadingByFingerprint,
  saveImportReading,
  type Database,
  type ImportContext,
} from '@kickoff/db';
import { CSV_LIMITS, csvToGrids, imageFingerprint, parseCsv } from '@kickoff/import';

import { READ_LIMIT } from './read.ts';

/** The model column of a reading made from a CSV file: nothing was paid for it. */
export const CSV_MODEL = 'csv';

export type CsvOutcome =
  | { readonly status: 'read'; readonly grids: number; readonly players: number }
  /** The same file was added before. */
  | { readonly status: 'duplicate' }
  | { readonly status: 'error'; readonly message: string };

const error = (message: string): CsvOutcome => ({ status: 'error', message });

export interface CsvInput {
  readonly poolId: string;
  readonly userId: string;
  readonly data: Uint8Array;
  readonly context: Pick<ImportContext, 'teams' | 'matches'>;
}

/**
 * Reads an uploaded CSV of picks for a pool's history import (#45), on the server, and saves
 * one picks grid per round, as if each were a screenshot. The review then places, checks and
 * saves them the same way. The caller has checked that the user is the pool's admin.
 */
export const readCsv = async (
  { db, now }: { readonly db: Database; readonly now: Date },
  { poolId, userId, data, context }: CsvInput,
): Promise<CsvOutcome> => {
  if (data.byteLength > CSV_LIMITS.bytes) {
    return error('This file is over 256 KB. Remove the columns you don’t need and try again.');
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return error('This file couldn’t be read. Export it from the sheet as CSV (UTF-8).');
  }
  const rows = parseCsv(text);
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
  const result = csvToGrids(rows, context);
  if (!result.ok) return error(result.error);
  if (!(await consumeRequestLimit(db, `import-read:${poolId}`, READ_LIMIT, now))) {
    return error('That’s a lot of files for one day. Try again tomorrow.');
  }
  for (const [index, grid] of result.grids.entries()) {
    await saveImportReading(db, {
      poolId,
      uploadedBy: userId,
      fingerprint: `${fingerprint}:${String(index)}`,
      reading: grid,
      model: CSV_MODEL,
    });
  }
  return {
    status: 'read',
    grids: result.grids.length,
    players: result.grids[0]?.picks.length ?? 0,
  };
};
