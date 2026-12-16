import {
  consumeRequestLimit,
  findImportReading,
  findReadingByFingerprint,
  reserveAiSpend,
  saveImportReading,
  settleAiSpend,
  type Database,
  type SpendCaps,
} from '@kickoff/db';
import { imageFingerprint, readingCost, ScreenshotReadError } from '@kickoff/import';

import { MOST_PER_READING } from './budget.ts';
import { MAX_IMAGE_BYTES, sniffImage } from './image.ts';
import { parseReading, readingRow } from './view.ts';

import type { ReadingRow } from './view.ts';
import type { ScreenshotReader } from '@kickoff/import';

export type ReadOutcome =
  | { readonly status: 'read'; readonly reading: ReadingRow }
  /** The same image was read before: nothing was spent. */
  | { readonly status: 'duplicate'; readonly reading: ReadingRow }
  | { readonly status: 'error'; readonly message: string };

/** Most screenshots one pool may have read a day: a whole season's worth, twice. */
export const READ_LIMIT = { limit: 100, windowMs: 24 * 60 * 60 * 1000 } as const;

export interface ReadDeps {
  readonly db: Database;
  readonly reader: ScreenshotReader;
  readonly caps: SpendCaps;
  readonly now: Date;
}

export interface ReadInput {
  readonly poolId: string;
  readonly userId: string;
  readonly data: Uint8Array;
}

const error = (message: string): ReadOutcome => ({ status: 'error', message });

const readError = (cause: unknown): ReadOutcome => {
  if (cause instanceof ScreenshotReadError && cause.reason === 'declined') {
    return error('This image couldn’t be read. Try a screenshot of the sheet itself.');
  }
  if (cause instanceof ScreenshotReadError) {
    return error('This one was too hard to read. Try a sharper or smaller screenshot.');
  }
  // The reader's own errors (network, rate limits) say nothing the admin can act on. Log the
  // kind only: the message could quote the request.
  console.error('Reading a screenshot failed:', cause instanceof Error ? cause.name : 'unknown');
  return error('Something went wrong reading this one. Try it again in a minute.');
};

/**
 * Reads one uploaded screenshot for a pool's history import and saves what was read (never the
 * image). The caller has checked that the user is the pool's admin. In order, the cheap checks
 * first: what the file is, its size, whether it was read before (free), the daily limit, then
 * the monthly spend caps, booked before the paid call.
 */
export const readScreenshot = async (
  { db, reader, caps, now }: ReadDeps,
  { poolId, userId, data }: ReadInput,
): Promise<ReadOutcome> => {
  const mediaType = sniffImage(data);
  if (!mediaType) return error('Only JPEG or PNG screenshots, please.');
  if (data.byteLength > MAX_IMAGE_BYTES) {
    return error('This image is over 3.5 MB. Crop it or send a smaller copy.');
  }

  const fingerprint = imageFingerprint(data);
  const seen = await findReadingByFingerprint(db, poolId, fingerprint);
  if (seen) {
    const saved = await findImportReading(db, poolId, seen);
    return { status: 'duplicate', reading: readingRow(seen, parseReading(saved?.reading)) };
  }

  if (!(await consumeRequestLimit(db, `import-read:${poolId}`, READ_LIMIT, now))) {
    return error('That’s a lot of screenshots for one day. Try again tomorrow.');
  }

  const booked = await reserveAiSpend(db, {
    poolId,
    purpose: 'screenshot-import',
    upTo: MOST_PER_READING,
    caps,
    now,
  });
  if (booked.status === 'over-cap') {
    return error(
      booked.cap === 'pool'
        ? 'This league has used its screenshot reading for this month.'
        : 'Screenshot reading is paused until next month.',
    );
  }

  let result;
  try {
    result = await reader.read({ data, mediaType });
  } catch (cause) {
    // The booking stays: a failed call may still have been charged.
    return readError(cause);
  }
  await settleAiSpend(db, booked.id, readingCost(result.model, result.usage));
  const id = await saveImportReading(db, {
    poolId,
    uploadedBy: userId,
    fingerprint,
    reading: result.screenshot,
    model: result.model,
  });
  return { status: 'read', reading: readingRow(id, result.screenshot) };
};
