'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { sealedNoticeCookie, sealedNoticeMaxAge } from '../../lib/picks/notice.ts';
import { submitPicks } from '../../lib/picks/submit.ts';

import type { SubmitPicksResult } from '../../lib/picks/submit.ts';

export type SubmitPicksState = SubmitPicksResult | { readonly status: 'signed-out' };

/** Stores sealed picks. The browser seals them first; this never sees a plain side. */
export async function submitSealedPicks(input: unknown): Promise<SubmitPicksState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const result = await submitPicks(database().db, user.id, input, new Date());
  if (result.status === 'saved') revalidatePath('/picks');
  return result;
}

/** Hides the "your picks are sealed" notice from now on. */
export async function dismissSealedNotice(): Promise<void> {
  (await cookies()).set(sealedNoticeCookie, 'hidden', {
    maxAge: sealedNoticeMaxAge,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    path: '/',
  });
}
