import { and, eq } from 'drizzle-orm';

import { pickReceiptsSent } from '../schema/reminders.ts';

import type { Database } from '../database.ts';

/**
 * Records that a player's sealed receipt for a round is going out. False when it already went, so
 * two saves that finish together never send it twice.
 */
export const claimPickReceipt = async (
  db: Database,
  { membershipId, roundId, now }: { membershipId: string; roundId: string; now: Date },
): Promise<boolean> => {
  const claimed = await db
    .insert(pickReceiptsSent)
    .values({ membershipId, roundId, sentAt: now })
    .onConflictDoNothing()
    .returning({ membershipId: pickReceiptsSent.membershipId });
  return claimed.length > 0;
};

/** Gives a claim back after the email failed to send, so the next complete save tries again. */
export const releasePickReceipt = async (
  db: Database,
  { membershipId, roundId }: { membershipId: string; roundId: string },
): Promise<void> => {
  await db
    .delete(pickReceiptsSent)
    .where(
      and(eq(pickReceiptsSent.membershipId, membershipId), eq(pickReceiptsSent.roundId, roundId)),
    );
};
