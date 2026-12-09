import { eq } from 'drizzle-orm';

import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export interface OnboardingInput {
  readonly userId: string;
  /** Display name, 1 to 30 characters after trimming (the database checks it too). */
  readonly name: string;
  /** IANA time zone, e.g. `Europe/London`. */
  readonly timeZone: string;
  readonly now: Date;
}

/** Saves the first sign-in step: the name other players see and the person's time zone. */
export const completeOnboarding = async (
  db: Database,
  { userId, name, timeZone, now }: OnboardingInput,
): Promise<void> => {
  await db
    .update(users)
    .set({ name, timeZone, onboardedAt: now, updatedAt: now })
    .where(eq(users.id, userId));
};

/** Turns pick receipt emails on or off (Settings). */
export const setReceiptEmails = async (
  db: Database,
  {
    userId,
    enabled,
    now,
  }: { readonly userId: string; readonly enabled: boolean; readonly now: Date },
): Promise<void> => {
  await db
    .update(users)
    .set({ receiptEmails: enabled, updatedAt: now })
    .where(eq(users.id, userId));
};
