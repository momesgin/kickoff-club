import { consumeRequestLimit, reserveAiSpend, settleAiSpend } from '@kickoff/db';
import { readingCost, ScreenshotReadError } from '@kickoff/import';

import { MOST_PER_LOGO_SHEET } from '../import/budget.ts';
import { MAX_IMAGE_BYTES, sniffImage } from '../import/image.ts';
import { MAX_LOGO_FILES } from './logo-limits.ts';

import type { Database, SpendCaps } from '@kickoff/db';
import type { LogoBox, LogoSheetReader } from '@kickoff/import';

/** A logo found in the image: where it is and the name the reader gave it. */
export interface FoundLogo {
  readonly name: string;
  /** The name came from the badge, not from text by it: worth a second look. */
  readonly fromBadge: boolean;
  readonly box: LogoBox;
}

export type FindLogosOutcome =
  | { readonly status: 'found'; readonly logos: readonly FoundLogo[] }
  | { readonly status: 'error'; readonly message: string };

/** Most images one pool may have read for logos a day: plenty of tries, a hard stop on loops. */
export const LOGO_SHEET_LIMIT = { limit: 20, windowMs: 24 * 60 * 60 * 1000 } as const;

export interface FindLogosDeps {
  readonly db: Database;
  readonly reader: LogoSheetReader;
  readonly caps: SpendCaps;
  readonly now: Date;
}

const error = (message: string): FindLogosOutcome => ({ status: 'error', message });

const clamp = (value: number) => Math.min(1000, Math.max(0, Math.round(value)));

/** A box inside the image with some size to it, or null for a box that can't be cut out. */
const cleanBox = ({ left, top, right, bottom }: LogoBox): LogoBox | null => {
  const box = {
    left: clamp(Math.min(left, right)),
    top: clamp(Math.min(top, bottom)),
    right: clamp(Math.max(left, right)),
    bottom: clamp(Math.max(top, bottom)),
  };
  return box.right - box.left >= 5 && box.bottom - box.top >= 5 ? box : null;
};

const readError = (cause: unknown): FindLogosOutcome => {
  if (cause instanceof ScreenshotReadError && cause.reason === 'declined') {
    return error('This image couldn’t be read. Try another picture of the logos.');
  }
  if (cause instanceof ScreenshotReadError) {
    return error('This image has too much in it. Try one with fewer logos, or upload files.');
  }
  // Log the kind only: the message could quote the request.
  console.error('Finding logos failed:', cause instanceof Error ? cause.name : 'unknown');
  return error('Something went wrong reading the image. Try again in a minute.');
};

/**
 * Finds the team logos in one image for a pool (#212). The caller has checked that the user is
 * the pool's admin. Cheap checks first, then the daily limit, then the monthly spend caps
 * (shared with the screenshot import), booked before the paid call. Nothing is stored: the
 * browser cuts the logos out of its own copy and sends them through the usual check screen.
 */
export const findLogos = async (
  { db, reader, caps, now }: FindLogosDeps,
  { poolId, data }: { readonly poolId: string; readonly data: Uint8Array },
): Promise<FindLogosOutcome> => {
  const mediaType = sniffImage(data);
  if (!mediaType) return error('That file couldn’t be read as an image.');
  if (data.byteLength > MAX_IMAGE_BYTES) return error('That image is too big. Try a smaller one.');

  if (!(await consumeRequestLimit(db, `logo-sheet:${poolId}`, LOGO_SHEET_LIMIT, now))) {
    return error('That’s a lot of images for one day. Try again tomorrow, or upload files.');
  }

  const booked = await reserveAiSpend(db, {
    poolId,
    purpose: 'team-logo-sheet',
    upTo: MOST_PER_LOGO_SHEET,
    caps,
    now,
  });
  if (booked.status === 'over-cap') {
    return error(
      booked.cap === 'pool'
        ? 'This league has used its image reading for this month. You can still upload files.'
        : 'Image reading is paused until next month. You can still upload files.',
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

  const logos = result.sheet.logos.flatMap((logo): FoundLogo[] => {
    const box = cleanBox(logo.box);
    return box ? [{ name: logo.name.trim(), fromBadge: logo.named_by === 'badge', box }] : [];
  });
  if (logos.length === 0) {
    return error('No team logos were found in that image. Try another one, or upload files.');
  }
  return { status: 'found', logos: logos.slice(0, MAX_LOGO_FILES) };
};
