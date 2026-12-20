'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { clearPicks, submitPicks } from '../../lib/picks/submit.ts';

import type { SubmitPicksResult } from '../../lib/picks/submit.ts';

export type SubmitPicksState = SubmitPicksResult | { readonly status: 'signed-out' };

/** Stores sealed picks. The browser seals them first; this never sees a plain side. */
export async function submitSealedPicks(input: unknown): Promise<SubmitPicksState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const result = await submitPicks(database().db, user.id, input, new Date());
  // My picks is one page for every league (#446).
  if (result.status === 'saved') revalidatePath('/picks');
  return result;
}

/** Takes back picks before the deadline (#484). Only match ids come in; nothing is sealed. */
export async function clearSealedPicks(input: unknown): Promise<SubmitPicksState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const result = await clearPicks(database().db, user.id, input, new Date());
  if (result.status === 'saved') revalidatePath('/picks');
  return result;
}
