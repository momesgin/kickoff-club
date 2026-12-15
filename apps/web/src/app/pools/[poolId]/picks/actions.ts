'use server';

import { describeEmailError } from '@kickoff/email';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';

import { env } from '../../../../env.ts';
import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { emailSender } from '../../../../lib/email.ts';
import { sendSealedReceiptOnce } from '../../../../lib/picks/receipt.ts';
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
    // One receipt per round, once every match has a pick. After the response, so a slow or
    // failing email never holds up or undoes the save.
    if (result.saved > 0 && result.complete)
      after(() => sendSealedReceipt(user.id, { membershipId, roundId }, now));
  }
  return result;
}

const sendSealedReceipt = async (
  userId: string,
  saved: { readonly membershipId: string; readonly roundId: string },
  now: Date,
) => {
  try {
    await sendSealedReceiptOnce(database().db, emailSender(), {
      userId,
      ...saved,
      appUrl: env().appUrl,
      now,
    });
  } catch (error) {
    // describeEmailError never quotes an address: other errors give their name only.
    console.error('Pick receipt not sent:', describeEmailError(error));
  }
};
