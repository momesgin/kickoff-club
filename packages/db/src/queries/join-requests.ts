import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { rounds } from '../schema/competitions.ts';
import { memberships, poolEmailInvites, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { findEmailInviteFor } from './email-invites.ts';

import type { Database } from '../database.ts';

export type JoinRequestResult =
  /** Invited by email: in straight away, no approval needed. */
  | { readonly status: 'joined'; readonly poolId: string }
  /** A pending request now waits for the admin. */
  | { readonly status: 'requested'; readonly poolId: string }
  /** Asked before and still waiting. */
  | { readonly status: 'pending'; readonly poolId: string }
  /** Already playing: nothing to ask. */
  | { readonly status: 'member'; readonly poolId: string }
  | { readonly status: 'not-found' };

/**
 * Asks to join the pool behind an invite code. Creates a pending membership, or turns a past one
 * (the player left) back into a request. Safe to repeat: a second ask changes nothing. Someone the
 * admin invited by email (to their verified address) joins at once, and the invite is used up.
 *
 * `claimMembershipId` names an imported placeholder the person says is them. That always waits for
 * the admin, invite or not: only they can tell whether "Mo M" on the old table is this person.
 */
export const requestToJoin = (
  db: Database,
  {
    inviteCode,
    userId,
    claimMembershipId,
    now,
  }: { inviteCode: string; userId: string; claimMembershipId?: string; now: Date },
): Promise<JoinRequestResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({ id: pools.id })
      .from(pools)
      .where(eq(pools.inviteCode, inviteCode));
    if (!pool) return { status: 'not-found' };

    const [existing] = await tx
      .select({ id: memberships.id, status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.poolId, pool.id), eq(memberships.userId, userId)));
    if (existing?.status === 'active') return { status: 'member', poolId: pool.id };

    // Only an unclaimed placeholder of this pool can be claimed; anything else is ignored. So is
    // a claim from someone who played here before: their own row already holds their points.
    const [claim] =
      claimMembershipId === undefined || existing
        ? []
        : await tx
            .select({ id: memberships.id })
            .from(memberships)
            .where(
              and(
                eq(memberships.id, claimMembershipId),
                eq(memberships.poolId, pool.id),
                isNull(memberships.userId),
              ),
            );
    const claimsMembershipId = claim?.id ?? null;

    const emailInviteId =
      claimsMembershipId === null ? await findEmailInviteFor(tx, pool.id, userId) : undefined;
    if (existing?.status === 'pending' && emailInviteId === undefined) {
      return { status: 'pending', poolId: pool.id };
    }

    const status = emailInviteId === undefined ? 'pending' : 'active';
    const joinedAt = status === 'active' ? now : null;
    const values = { status, joinedAt, claimsMembershipId, updatedAt: now } as const;
    if (existing) {
      // Came back after leaving: the old row (and its past points) waits for approval again.
      await tx
        .update(memberships)
        .set({ ...values, role: 'player', leftAt: null })
        .where(eq(memberships.id, existing.id));
    } else {
      await tx
        .insert(memberships)
        .values({ ...values, poolId: pool.id, userId, createdAt: now })
        .onConflictDoNothing();
    }
    if (emailInviteId === undefined) return { status: 'requested', poolId: pool.id };
    await tx.delete(poolEmailInvites).where(eq(poolEmailInvites.id, emailInviteId));
    return { status: 'joined', poolId: pool.id };
  });

/** Whether this person runs the pool: an active admin or co-admin. */
export const isPoolAdmin = async (db: Database, poolId: string, userId: string) => {
  const [row] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(
      and(
        eq(memberships.poolId, poolId),
        eq(memberships.userId, userId),
        eq(memberships.status, 'active'),
        inArray(memberships.role, ['admin', 'co_admin']),
      ),
    );
  return row !== undefined;
};

/**
 * People waiting to join a pool, oldest first. The email is only for telling two people with the
 * same name apart: pages show it masked (see the web app's `maskEmail`), never in full.
 */
export const listJoinRequests = (db: Database, poolId: string) => {
  const claimed = alias(memberships, 'claimed');
  return db
    .select({
      membershipId: memberships.id,
      name: users.name,
      email: users.email,
      /** The imported row they say is them, if any. */
      claimName: claimed.placeholderName,
      askedAt: memberships.updatedAt,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .leftJoin(claimed, and(eq(claimed.id, memberships.claimsMembershipId), isNull(claimed.userId)))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'pending')))
    .orderBy(asc(memberships.updatedAt), asc(memberships.id));
};

export type JoinRequest = Awaited<ReturnType<typeof listJoinRequests>>[number];

/**
 * An admin's answer to a join request. Approving makes the player active from now; declining
 * removes the request, so they can ask again later. False when there is no such pending request
 * in this pool (already answered, or someone else's pool).
 *
 * Approving a request that claims an imported placeholder moves the person into that row, so its
 * past picks and points become theirs; the request's own row goes. If someone else got the row
 * first, they join as a new player instead. Approving also uses up any email invite they had.
 */
export const answerJoinRequest = (
  db: Database,
  {
    poolId,
    membershipId,
    approve,
    now,
  }: { poolId: string; membershipId: string; approve: boolean; now: Date },
): Promise<boolean> =>
  db.transaction(async (tx) => {
    const [request] = await tx
      .select({
        userId: memberships.userId,
        claimsMembershipId: memberships.claimsMembershipId,
        email: users.email,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(
          eq(memberships.id, membershipId),
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'pending'),
        ),
      )
      .for('update');
    if (!request) return false;

    if (!approve) {
      await tx
        .update(memberships)
        .set({ status: 'left', leftAt: now, claimsMembershipId: null, updatedAt: now })
        .where(eq(memberships.id, membershipId));
      return true;
    }

    await tx
      .delete(poolEmailInvites)
      .where(and(eq(poolEmailInvites.poolId, poolId), eq(poolEmailInvites.email, request.email)));

    if (request.claimsMembershipId !== null) {
      const [placeholder] = await tx
        .select({ id: memberships.id })
        .from(memberships)
        .where(
          and(
            eq(memberships.id, request.claimsMembershipId),
            eq(memberships.poolId, poolId),
            isNull(memberships.userId),
          ),
        )
        .for('update');
      if (placeholder) {
        // The request row goes first: a person is in a pool at most once.
        await tx.delete(memberships).where(eq(memberships.id, membershipId));
        await tx
          .update(memberships)
          .set({
            userId: request.userId,
            placeholderName: null,
            status: 'active',
            joinedAt: now,
            leftAt: null,
            updatedAt: now,
          })
          .where(eq(memberships.id, placeholder.id));
        return true;
      }
    }

    await tx
      .update(memberships)
      .set({ status: 'active', joinedAt: now, claimsMembershipId: null, updatedAt: now })
      .where(eq(memberships.id, membershipId));
    return true;
  });

/**
 * Rows from an imported table that nobody has claimed yet, with their points so far, for the
 * "Already on their old table?" choice on the invite page. Names and points only.
 */
export const listClaimablePlaceholders = (db: Database, poolId: string) =>
  db
    .selectDistinctOn([memberships.id], {
      membershipId: memberships.id,
      name: memberships.placeholderName,
      totalPoints: roundStandings.totalPoints,
    })
    .from(memberships)
    .leftJoin(roundStandings, eq(roundStandings.membershipId, memberships.id))
    .leftJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .where(
      and(
        eq(memberships.poolId, poolId),
        isNull(memberships.userId),
        eq(memberships.status, 'active'),
      ),
    )
    .orderBy(memberships.id, desc(rounds.number));

export type ClaimablePlaceholder = Awaited<ReturnType<typeof listClaimablePlaceholders>>[number];

/** A person's own request to a pool: its status and the imported row it claims, if any. */
export const findMyRequest = async (db: Database, poolId: string, userId: string) => {
  const claimed = alias(memberships, 'claimed');
  const [row] = await db
    .select({ status: memberships.status, claimName: claimed.placeholderName })
    .from(memberships)
    .leftJoin(claimed, and(eq(claimed.id, memberships.claimsMembershipId), isNull(claimed.userId)))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, userId)));
  return row;
};

/** The pools a person has asked to join and is still waiting on, for Your pools. */
export const listMyPendingPools = (db: Database, userId: string) =>
  db
    .select({ poolId: pools.id, poolName: pools.name, inviteCode: pools.inviteCode })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'pending')))
    .orderBy(asc(pools.name));

/** Where a person stands with a pool: pending, active or left; undefined if they never asked. */
export const findMembershipStatus = async (db: Database, poolId: string, userId: string) => {
  const [row] = await db
    .select({ status: memberships.status })
    .from(memberships)
    .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, userId)));
  return row?.status;
};

/** A pool's invite code, for its admins to share. Callers check the person runs the pool. */
export const findInviteCode = async (db: Database, poolId: string) => {
  const [row] = await db
    .select({ inviteCode: pools.inviteCode })
    .from(pools)
    .where(eq(pools.id, poolId));
  return row?.inviteCode;
};
