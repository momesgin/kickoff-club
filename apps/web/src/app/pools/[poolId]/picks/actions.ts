'use server';

import { describeEmailError, pickReceiptEmail } from '@kickoff/email';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { after } from 'next/server';

import { env } from '../../../../env.ts';
import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { emailSender } from '../../../../lib/email.ts';
import { sealedNoticeCookie, sealedNoticeMaxAge } from '../../../../lib/picks/notice.ts';
import { sealedReceipt } from '../../../../lib/picks/receipt.ts';
import { submitPicks } from '../../../../lib/picks/submit.ts';
import { submitPicksSchema } from '../../../../lib/picks/validate.ts';

import type { SubmitPicksResult } from '../../../../lib/picks/submit.ts';

export type SubmitPicksState = SubmitPicksResult | { readonly status: 'signed-out' };

/** Stores sealed picks. The browser seals them first; this never sees a plain side. */
export async function submitSealedPicks(input: unknown): Promise<SubmitPicksState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const now = new Date();
  const result = await submitPicks(database().db, user.id, input, now);
  if (result.status === 'saved') {
    // Every pool's My picks: the action doesn't know the URL, and the page is per player anyway.
    revalidatePath('/pools/[poolId]/picks', 'page');
    // submitPicks accepted the input, so it parses.
    const { membershipId, roundId } = submitPicksSchema.parse(input);
    // After the response, so a slow or failing email never holds up or undoes the submit.
    if (result.saved > 0) after(() => sendSealedReceipt(user.id, { membershipId, roundId }, now));
  }
  return result;
}

const sendSealedReceipt = async (
  userId: string,
  saved: { readonly membershipId: string; readonly roundId: string },
  now: Date,
) => {
  try {
    const receipt = await sealedReceipt(database().db, {
      userId,
      ...saved,
      appUrl: env().appUrl,
      now,
    });
    if (receipt) await emailSender().send(await pickReceiptEmail(receipt));
  } catch (error) {
    // describeEmailError never quotes an address: other errors give their name only.
    console.error('Pick receipt not sent:', describeEmailError(error));
  }
};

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
