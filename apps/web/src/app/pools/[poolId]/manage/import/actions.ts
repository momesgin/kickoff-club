'use server';

import {
  deleteImportReading,
  listImportReadings,
  listPlayerPools,
  loadImportContext,
  saveImport,
} from '@kickoff/db';
import { CSV_LIMITS } from '@kickoff/import';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { readCsv } from '../../../../../lib/import/csv.ts';
import { MAX_IMAGE_BYTES } from '../../../../../lib/import/image.ts';
import { readScreenshot } from '../../../../../lib/import/read.ts';
import {
  nameField,
  parseChoice,
  poolPlan,
  resolvePicks,
} from '../../../../../lib/import/review.ts';
import { csvSheetReader, importCaps, screenshotReader } from '../../../../../lib/import/server.ts';
import { isPoolFinished } from '../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../lib/pools/log-activity.ts';
import { rescorePool } from '../../../../../lib/pools/rescore.ts';

import type { CsvOutcome } from '../../../../../lib/import/csv.ts';
import type { ReadOutcome } from '../../../../../lib/import/read.ts';

/**
 * The admin of this pool, or null. Importing is the admin's alone (Mo, Dec 10), and a finished
 * pool takes no import (#412).
 */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' && !(await isPoolFinished(poolId)) ? user : null;
};

/** Reads one screenshot (`image`) for the pool's history import. One image per call. */
export async function readScreenshotAction(poolId: string, form: FormData): Promise<ReadOutcome> {
  const user = await adminOf(poolId);
  if (!user) return { status: 'error', message: 'Only the admin can import results.' };
  const reader = screenshotReader();
  if (!reader) return { status: 'error', message: 'Importing is turned off.' };
  const image = form.get('image');
  if (!(image instanceof File)) return { status: 'error', message: 'Choose a screenshot.' };
  // Refuse a big upload before reading it into memory; the bytes are checked again after.
  if (image.size > MAX_IMAGE_BYTES) {
    return {
      status: 'error',
      message: 'This image is over 3.5 MB. Crop it or send a smaller copy.',
    };
  }

  const outcome = await readScreenshot(
    { db: database().db, reader, caps: importCaps(), now: new Date() },
    { poolId, userId: user.id, data: new Uint8Array(await image.arrayBuffer()) },
  );
  if (outcome.status === 'read') revalidatePath(`/pools/${poolId}/manage/import`);
  return outcome;
}

/** Reads one CSV file of picks (`file`) for the pool's history import (#45), in any layout. */
export async function readCsvAction(poolId: string, form: FormData): Promise<CsvOutcome> {
  const user = await adminOf(poolId);
  if (!user) return { status: 'error', message: 'Only the admin can import results.' };
  const reader = csvSheetReader();
  if (!reader) return { status: 'error', message: 'Importing is turned off.' };
  const file = form.get('file');
  if (!(file instanceof File)) return { status: 'error', message: 'Choose a CSV file.' };
  // Refuse a big upload before reading it into memory; the size is checked again after.
  if (file.size > CSV_LIMITS.bytes) {
    return {
      status: 'error',
      message: 'This file is over 100 KB. Remove the columns you don’t need and try again.',
    };
  }
  const { db } = database();
  const context = await loadImportContext(db, poolId);
  if (!context) return { status: 'error', message: 'This pool can’t take an import.' };
  const outcome = await readCsv(
    { db, reader, caps: importCaps(), now: new Date() },
    { poolId, userId: user.id, data: new Uint8Array(await file.arrayBuffer()), context },
  );
  if (outcome.status === 'read') revalidatePath(`/pools/${poolId}/manage/import`);
  return outcome;
}

/** Deletes one reading from the import (the money spent on it stays counted). */
export async function removeReadingAction(poolId: string, readingId: string): Promise<void> {
  if (z.uuid().safeParse(readingId).success && (await adminOf(poolId))) {
    await deleteImportReading(database().db, poolId, readingId);
  }
  revalidatePath(`/pools/${poolId}/manage/import`);
  redirect(`/pools/${poolId}/manage/import`);
}

/**
 * Saves the import with the admin's choice for each name, then works the table out again. The
 * plan is made again here from the saved readings: only the name choices come from the form.
 */
export async function saveImportAction(poolId: string, form: FormData): Promise<void> {
  const admin = await adminOf(poolId);
  if (!admin) redirect(`/pools/${poolId}/manage/import`);
  const { db } = database();
  const [context, readings] = await Promise.all([
    loadImportContext(db, poolId),
    listImportReadings(db, poolId),
  ]);
  if (!context) redirect(`/pools/${poolId}/manage/import`);
  const plan = poolPlan(context, readings);
  const picks = resolvePicks(plan, (key) => parseChoice(form.get(nameField(key))));
  const result = await saveImport(db, { poolId, picks, now: new Date() });
  await rescorePool(db, poolId);
  if (result.saved > 0) {
    await logActivity(poolId, admin.id, {
      kind: 'import_saved',
      picks: result.saved,
      playersAdded: result.playersAdded,
      rounds: plan.rounds.filter((round) => !round.skipped).map((round) => round.number),
    });
  }
  revalidatePath(`/pools/${poolId}`, 'layout');
  redirect(
    `/pools/${poolId}/manage/import?saved=${String(result.saved)}&added=${String(result.playersAdded)}`,
  );
}
