import { and, eq, like, ne } from 'drizzle-orm';

import { accounts } from '../schema/auth.ts';
import { memberships, pools } from '../schema/pools.ts';
import { requestLimits } from '../schema/request-limits.ts';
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

/** The emails a person can turn on or off in Settings. */
export interface EmailPreferences {
  readonly receiptEmails: boolean;
  readonly reminder: 'off' | 'day_before' | 'two_hours' | 'custom';
  /** With `custom`: "HH:MM" in the person's time zone. */
  readonly reminderTime: string | null;
  readonly revealAlerts: boolean;
  readonly weeklyRecap: boolean;
}

/** Saves one or more email settings (each switch on the profile page saves on its own). */
export const updateEmailPreferences = async (
  db: Database,
  {
    userId,
    changes,
    now,
  }: { readonly userId: string; readonly changes: Partial<EmailPreferences>; readonly now: Date },
): Promise<void> => {
  if (Object.keys(changes).length === 0) return;
  await db
    .update(users)
    .set({ ...changes, updatedAt: now })
    .where(eq(users.id, userId));
};

/** Changes the name other players see (1 to 30 characters; the database checks it too). */
export const renameUser = async (
  db: Database,
  { userId, name, now }: { readonly userId: string; readonly name: string; readonly now: Date },
): Promise<void> => {
  await db.update(users).set({ name, updatedAt: now }).where(eq(users.id, userId));
};

/** Changes the time zone kickoff times, deadlines and reminders use. */
export const setTimeZone = async (
  db: Database,
  {
    userId,
    timeZone,
    now,
  }: { readonly userId: string; readonly timeZone: string; readonly now: Date },
): Promise<void> => {
  await db.update(users).set({ timeZone, updatedAt: now }).where(eq(users.id, userId));
};

/** What the profile page shows about the person: their details, email settings and sign-in. */
export const findProfile = async (db: Database, userId: string) => {
  const [user] = await db
    .select({
      name: users.name,
      email: users.email,
      timeZone: users.timeZone,
      receiptEmails: users.receiptEmails,
      reminder: users.reminder,
      reminderTime: users.reminderTime,
      revealAlerts: users.revealAlerts,
      weeklyRecap: users.weeklyRecap,
    })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) return null;
  const linked = await db
    .select({ provider: accounts.providerId })
    .from(accounts)
    .where(eq(accounts.userId, userId));
  return { ...user, signInProviders: linked.map((account) => account.provider).sort() };
};

export type Profile = NonNullable<Awaited<ReturnType<typeof findProfile>>>;

export type DeleteAccountResult =
  | { readonly deleted: true }
  /** The person is the only admin of pools that still have other players. */
  | { readonly deleted: false; readonly soleAdminOf: readonly string[] };

/**
 * Deletes a person and everything that is theirs: sessions, sign-in links, memberships and, with
 * them, their sealed picks, and their request counters. Pools they created stay for the other
 * players. Refused while they are the only active admin of a pool with other active players,
 * so a pool is never left without someone to run it.
 */
export const deleteAccount = (db: Database, userId: string): Promise<DeleteAccountResult> =>
  db.transaction(async (tx) => {
    const adminPools = await tx
      .select({ poolId: memberships.poolId, poolName: pools.name })
      .from(memberships)
      .innerJoin(pools, eq(pools.id, memberships.poolId))
      .where(
        and(
          eq(memberships.userId, userId),
          eq(memberships.status, 'active'),
          eq(memberships.role, 'admin'),
        ),
      );

    const blocking: string[] = [];
    for (const { poolId, poolName } of adminPools) {
      const others = await tx
        .select({ role: memberships.role })
        .from(memberships)
        .where(
          and(
            eq(memberships.poolId, poolId),
            eq(memberships.status, 'active'),
            // Real people only: imported placeholders (no user) can't run a pool, and a null
            // user id never matches here.
            ne(memberships.userId, userId),
          ),
        );
      const anotherAdmin = others.some((member) => member.role === 'admin');
      if (others.length > 0 && !anotherAdmin) blocking.push(poolName);
    }
    if (blocking.length > 0) return { deleted: false, soleAdminOf: blocking };

    await tx.delete(requestLimits).where(like(requestLimits.key, `%:${userId}`));
    await tx.delete(users).where(eq(users.id, userId));
    return { deleted: true };
  });
