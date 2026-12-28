import { and, count, eq, like, ne } from 'drizzle-orm';

import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { requestLimits } from '../schema/request-limits.ts';
import { users } from '../schema/users.ts';
import { addPlayersToCompetitionLeagues } from './competition-leagues.ts';

import type { Database } from '../database.ts';

export interface OnboardingInput {
  readonly userId: string;
  /** Display name, 1 to 30 characters after trimming (the database checks it too). */
  readonly name: string;
  /** IANA time zone, e.g. `Europe/London`. */
  readonly timeZone: string;
  readonly now: Date;
}

/**
 * Saves the first sign-in step: the name other players see and the person's time zone. The
 * player then joins every open competition league, like EPL (#471).
 */
export const completeOnboarding = async (
  db: Database,
  { userId, name, timeZone, now }: OnboardingInput,
): Promise<void> => {
  await db
    .update(users)
    .set({ name, timeZone, onboardedAt: now, updatedAt: now })
    .where(eq(users.id, userId));
  await addPlayersToCompetitionLeagues(db, { now, userId });
};

/** The emails a person can turn on or off in Settings. */
export interface EmailPreferences {
  readonly receiptEmails: boolean;
  readonly reminder: 'off' | 'day_before' | 'two_hours' | 'custom';
  /** With `custom`: "HH:MM" in the person's time zone. */
  readonly reminderTime: string | null;
  readonly revealAlerts: boolean;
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

/** What the profile page shows about the person: their details and email settings. */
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
    })
    .from(users)
    .where(eq(users.id, userId));
  return user ?? null;
};

export type Profile = NonNullable<Awaited<ReturnType<typeof findProfile>>>;

export type DeleteAccountResult =
  | { readonly deleted: true }
  /** The person is the only admin of pools that still have other players. */
  | { readonly deleted: false; readonly soleAdminOf: readonly string[] };

/** The names of the pools that would be left without an admin, though others still play in them. */
const poolsOnlyRunBy = async (
  db: Pick<Database, 'select'>,
  userId: string,
): Promise<readonly string[]> => {
  const adminPools = await db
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
    const others = await db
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
  return blocking;
};

/**
 * Deletes a person and everything that is theirs: sessions, sign-in links, memberships and, with
 * them, their sealed picks, and their request counters. Pools they created stay for the other
 * players. Refused while they are the only active admin of a pool with other active players,
 * so a pool is never left without someone to run it.
 */
export const deleteAccount = (db: Database, userId: string): Promise<DeleteAccountResult> =>
  db.transaction(async (tx) => {
    const soleAdminOf = await poolsOnlyRunBy(tx, userId);
    if (soleAdminOf.length > 0) return { deleted: false, soleAdminOf };

    await tx.delete(requestLimits).where(like(requestLimits.key, `%:${userId}`));
    await tx.delete(users).where(eq(users.id, userId));
    return { deleted: true };
  });

/** What goes with an account. Says how many matches were picked, never what was picked. */
export interface AccountSummary {
  readonly email: string;
  readonly name: string;
  readonly leagues: readonly string[];
  readonly matchesPicked: number;
}

export type DeleteAccountByEmailResult =
  | { readonly status: 'deleted' | 'dry-run'; readonly account: AccountSummary }
  | {
      readonly status: 'sole-admin';
      readonly account: AccountSummary;
      readonly soleAdminOf: readonly string[];
    }
  | { readonly status: 'not-found'; readonly email: string };

/**
 * Deletes one account by email address, for the owner to run when someone asks (#642). The same
 * deletion as "Delete my account" in Profile, so it is refused in the same cases. A dry run says
 * what would happen and changes nothing.
 */
export const deleteAccountByEmail = async (
  db: Database,
  input: { readonly email: string; readonly dryRun: boolean },
): Promise<DeleteAccountByEmailResult> => {
  const email = input.email.trim().toLowerCase();
  const [user] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.email, email));
  if (!user) return { status: 'not-found', email };

  const leagues = await db
    .select({ name: pools.name })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .where(and(eq(memberships.userId, user.id), eq(memberships.status, 'active')))
    .orderBy(pools.name);
  const [picked] = await db.select({ n: count() }).from(picks).where(eq(picks.userId, user.id));
  const account = {
    email,
    name: user.name,
    leagues: leagues.map((league) => league.name),
    matchesPicked: picked?.n ?? 0,
  };

  if (input.dryRun) {
    const soleAdminOf = await poolsOnlyRunBy(db, user.id);
    return soleAdminOf.length > 0
      ? { status: 'sole-admin', account, soleAdminOf }
      : { status: 'dry-run', account };
  }
  const result = await deleteAccount(db, user.id);
  return result.deleted
    ? { status: 'deleted', account }
    : { status: 'sole-admin', account, soleAdminOf: result.soleAdminOf };
};
