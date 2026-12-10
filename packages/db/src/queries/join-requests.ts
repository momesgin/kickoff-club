import { and, asc, eq, inArray } from 'drizzle-orm';

import { memberships, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export type JoinRequestResult =
  /** A pending request now waits for the admin. */
  | { readonly status: 'requested'; readonly poolId: string }
  /** Asked before and still waiting. */
  | { readonly status: 'pending'; readonly poolId: string }
  /** Already playing: nothing to ask. */
  | { readonly status: 'member'; readonly poolId: string }
  | { readonly status: 'not-found' };

/**
 * Asks to join the pool behind an invite code. Creates a pending membership, or turns a past one
 * (the player left) back into a request. Safe to repeat: a second ask changes nothing.
 */
export const requestToJoin = (
  db: Database,
  { inviteCode, userId, now }: { inviteCode: string; userId: string; now: Date },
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
    if (existing?.status === 'pending') return { status: 'pending', poolId: pool.id };

    if (existing) {
      // Came back after leaving: the old row (and its past points) waits for approval again.
      await tx
        .update(memberships)
        .set({ status: 'pending', role: 'player', leftAt: null, updatedAt: now })
        .where(eq(memberships.id, existing.id));
    } else {
      await tx
        .insert(memberships)
        .values({ poolId: pool.id, userId, status: 'pending', createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    return { status: 'requested', poolId: pool.id };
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
export const listJoinRequests = (db: Database, poolId: string) =>
  db
    .select({
      membershipId: memberships.id,
      name: users.name,
      email: users.email,
      askedAt: memberships.updatedAt,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'pending')))
    .orderBy(asc(memberships.updatedAt), asc(memberships.id));

export type JoinRequest = Awaited<ReturnType<typeof listJoinRequests>>[number];

/**
 * An admin's answer to a join request. Approving makes the player active from now; declining
 * removes the request, so they can ask again later. False when there is no such pending request
 * in this pool (already answered, or someone else's pool).
 */
export const answerJoinRequest = async (
  db: Database,
  {
    poolId,
    membershipId,
    approve,
    now,
  }: { poolId: string; membershipId: string; approve: boolean; now: Date },
): Promise<boolean> => {
  const pending = and(
    eq(memberships.id, membershipId),
    eq(memberships.poolId, poolId),
    eq(memberships.status, 'pending'),
  );
  const rows = approve
    ? await db
        .update(memberships)
        .set({ status: 'active', joinedAt: now, updatedAt: now })
        .where(pending)
        .returning({ id: memberships.id })
    : await db
        .update(memberships)
        .set({ status: 'left', leftAt: now, updatedAt: now })
        .where(pending)
        .returning({ id: memberships.id });
  return rows.length > 0;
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
