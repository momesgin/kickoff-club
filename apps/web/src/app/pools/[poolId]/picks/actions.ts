'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { submitPicks } from '../../../../lib/picks/submit.ts';

import type { SubmitPicksResult } from '../../../../lib/picks/submit.ts';

export type SubmitPicksState = SubmitPicksResult | { readonly status: 'signed-out' };

/** Stores sealed picks. The browser seals them first; this never sees a plain side. */
export async function submitSealedPicks(input: unknown): Promise<SubmitPicksState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const result = await submitPicks(database().db, user.id, input, new Date());
  // Every pool's My picks: the action doesn't know the URL, and the page is per player anyway.
  if (result.status === 'saved') revalidatePath('/pools/[poolId]/picks', 'page');
  return result;
}
