'use server';

import { deleteImportReading, listPlayerPools } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { MAX_IMAGE_BYTES } from '../../../../../lib/import/image.ts';
import { readScreenshot } from '../../../../../lib/import/read.ts';
import { importCaps, screenshotReader } from '../../../../../lib/import/server.ts';

import type { ReadOutcome } from '../../../../../lib/import/read.ts';

/** The admin of this pool, or null. Importing is the admin's alone (Mo, Dec 10). */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' ? user : null;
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

/** Deletes one reading from the import (the money spent on it stays counted). */
export async function removeReadingAction(poolId: string, readingId: string): Promise<void> {
  if (z.uuid().safeParse(readingId).success && (await adminOf(poolId))) {
    await deleteImportReading(database().db, poolId, readingId);
  }
  revalidatePath(`/pools/${poolId}/manage/import`);
  redirect(`/pools/${poolId}/manage/import`);
}
