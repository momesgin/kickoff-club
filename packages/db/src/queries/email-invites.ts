import { and, asc, eq, inArray } from 'drizzle-orm';

import { memberships, poolEmailInvites } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export interface AddEmailInvitesResult {
  /** New invites: send these an email. */
  readonly invited: readonly string[];
  /** Invited before and still open. No second email. */
  readonly alreadyInvited: readonly string[];
  /** Already playing in the pool. */
  readonly alreadyMembers: readonly string[];
}

/**
 * Invites people to a pool by email. Addresses are stored in lower case (they match `users.email`
 * exactly) and each pool invites an address once. Callers check the inviter runs the pool.
 */
export const addEmailInvites = (
  db: Database,
  {
    poolId,
    emails,
    invitedBy,
    now,
  }: { poolId: string; emails: readonly string[]; invitedBy: string; now: Date },
): Promise<AddEmailInvitesResult> =>
  db.transaction(async (tx) => {
    const wanted = [...new Set(emails.map((email) => email.trim().toLowerCase()))];
    if (wanted.length === 0) return { invited: [], alreadyInvited: [], alreadyMembers: [] };

    const members = await tx
      .select({ email: users.email })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'active'),
          inArray(users.email, wanted),
        ),
      );
    const memberEmails = new Set(members.map((row) => row.email));
    const toInvite = wanted.filter((email) => !memberEmails.has(email));

    const inserted =
      toInvite.length === 0
        ? []
        : await tx
            .insert(poolEmailInvites)
            .values(
              toInvite.map((email) => ({
                poolId,
                email,
                invitedBy,
                createdAt: now,
                updatedAt: now,
              })),
            )
            .onConflictDoNothing()
            .returning({ email: poolEmailInvites.email });
    const invited = new Set(inserted.map((row) => row.email));

    return {
      invited: toInvite.filter((email) => invited.has(email)),
      alreadyInvited: toInvite.filter((email) => !invited.has(email)),
      alreadyMembers: wanted.filter((email) => memberEmails.has(email)),
    };
  });

/** A pool's open email invites, oldest first, for its admins. */
export const listEmailInvites = (db: Database, poolId: string) =>
  db
    .select({ id: poolEmailInvites.id, email: poolEmailInvites.email })
    .from(poolEmailInvites)
    .where(eq(poolEmailInvites.poolId, poolId))
    .orderBy(asc(poolEmailInvites.createdAt), asc(poolEmailInvites.email));

export type EmailInvite = Awaited<ReturnType<typeof listEmailInvites>>[number];

/** Cancels an open invite. False when it isn't this pool's (or is already gone). */
export const cancelEmailInvite = async (
  db: Database,
  { poolId, inviteId }: { poolId: string; inviteId: string },
): Promise<boolean> => {
  const rows = await db
    .delete(poolEmailInvites)
    .where(and(eq(poolEmailInvites.id, inviteId), eq(poolEmailInvites.poolId, poolId)))
    .returning({ id: poolEmailInvites.id });
  return rows.length > 0;
};

/**
 * The open invite for this person's address in this pool, if any. Only a verified address counts:
 * otherwise anyone could sign up with someone else's email and skip the admin's approval.
 */
export const findEmailInviteFor = async (
  db: Database,
  poolId: string,
  userId: string,
): Promise<string | undefined> => {
  const [row] = await db
    .select({ id: poolEmailInvites.id })
    .from(poolEmailInvites)
    .innerJoin(users, eq(users.email, poolEmailInvites.email))
    .where(
      and(eq(poolEmailInvites.poolId, poolId), eq(users.id, userId), eq(users.emailVerified, true)),
    );
  return row?.id;
};
