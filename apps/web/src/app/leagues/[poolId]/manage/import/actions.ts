'use server';

import {
  deleteImportReading,
  findImportMode,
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
  canSave,
  nameField,
  parseChoice,
  pointsField,
  poolPlan,
  resolvePlayers,
} from '../../../../../lib/import/review.ts';
import { csvSheetReader, importCaps, screenshotReader } from '../../../../../lib/import/server.ts';
import { poolHref } from '../../../../../lib/pools/current.ts';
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

const lockedMessage =
  'Picks for this league’s first round have closed, so the app counts the points from here.';

/** Reads one screenshot (`image`) for the pool's history import. One image per call. */
export async function readScreenshotAction(poolId: string, form: FormData): Promise<ReadOutcome> {
  const user = await adminOf(poolId);
  if (!user) return { status: 'error', message: 'Only the admin can import results.' };
  if ((await findImportMode(database().db, poolId)) === 'locked') {
    return { status: 'error', message: lockedMessage };
  }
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
  if (outcome.status === 'read') revalidatePath(`/leagues/${poolId}/manage/import`);
  return outcome;
}

/** Reads one CSV file of picks (`file`) for the pool's history import (#45), in any layout. */
export async function readCsvAction(poolId: string, form: FormData): Promise<CsvOutcome> {
  const user = await adminOf(poolId);
  if (!user) return { status: 'error', message: 'Only the admin can import results.' };
  if ((await findImportMode(database().db, poolId)) === 'locked') {
    return { status: 'error', message: lockedMessage };
  }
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
  if (!context) return { status: 'error', message: 'This league can’t take an import.' };
  const outcome = await readCsv(
    { db, reader, caps: importCaps(), now: new Date() },
    { poolId, userId: user.id, data: new Uint8Array(await file.arrayBuffer()), context },
  );
  if (outcome.status === 'read') revalidatePath(`/leagues/${poolId}/manage/import`);
  return outcome;
}

const tableOnlyMessage =
  'This league has started, so only a table can be imported. The app counts the picks itself.';

/** Deletes one reading from the import (the money spent on it stays counted). */
export async function removeReadingAction(poolId: string, readingId: string): Promise<void> {
  if (z.uuid().safeParse(readingId).success && (await adminOf(poolId))) {
    await deleteImportReading(database().db, poolId, readingId);
  }
  revalidatePath(`/leagues/${poolId}/manage/import`);
  redirect(`/leagues/${poolId}/manage/import`);
}

export type SaveImportState = { readonly error: string } | null;

/**
 * Saves starting points from the import, or totals once a home/away league has started (#671),
 * with the admin's player and points for each name, then works the table out again. The plan is made again here from the saved readings: only the
 * choices and points come from the form. A problem comes back to the form, so nothing typed is
 * lost.
 */
export async function saveImportAction(
  poolId: string,
  _previous: SaveImportState,
  form: FormData,
): Promise<SaveImportState> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can import results.' };
  const { db } = database();
  const [context, readings] = await Promise.all([
    loadImportContext(db, poolId),
    listImportReadings(db, poolId),
  ]);
  if (!context) return { error: 'This league can’t take an import.' };
  if (context.mode === 'locked') return { error: lockedMessage };
  const plan = poolPlan(context, readings);
  if (!canSave(context.mode, plan)) return { error: tableOnlyMessage };
  const resolved = resolvePlayers(
    plan,
    context.players,
    (key) => parseChoice(form.get(nameField(key))),
    (key) => form.get(pointsField(key)),
  );
  if (!resolved.ok) return { error: resolved.error };
  const result = await saveImport(db, { poolId, players: resolved.players, now: new Date() });
  if (result.status === 'locked') return { error: lockedMessage };
  if (result.status === 'too-low') {
    const name = context.players.find((p) => p.membershipId === result.membershipId)?.name;
    const counted = String(result.counted);
    return {
      error: `${name ?? 'One player'} has ${counted} from their picks in the app, so use ${counted} or more.`,
    };
  }
  if (result.players > 0) {
    await rescorePool(db, poolId);
    await logActivity(poolId, admin.id, {
      kind: 'import_saved',
      players: result.players,
      playersAdded: result.playersAdded,
      ...(result.totals && { total: true as const }),
    });
  }
  revalidatePath(`/leagues/${poolId}`, 'layout');
  // The table shows the new points, and lists the import under the admin's changes (#672).
  redirect(poolHref(poolId, 'table'));
}
