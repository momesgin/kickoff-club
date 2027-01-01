import { and, asc, eq, inArray } from 'drizzle-orm';

import { memberships, poolEmailInvites, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { findEmailInviteFor } from './email-invites.ts';
import { isPoolSeasonFinished, isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';

export type JoinRequestResult =
  /** In straight away: the league needs no approval, or an admin invited them by email. */
  | { readonly status: 'joined'; readonly poolId: string }
  /** A pending request now waits for the admin. */
  | { readonly status: 'requested'; readonly poolId: string }
  /** Asked before and still waiting. */
  | { readonly status: 'pending'; readonly poolId: string }
  /** Already playing: nothing to ask. */
  | { readonly status: 'member'; readonly poolId: string }
  /** The pool's season is over, so nobody new can join. */
  | { readonly status: 'closed'; readonly poolId: string }
  | { readonly status: 'not-found' };

/**
 * Asks to join the pool behind an invite code. Creates a pending membership, or turns a past one
 * (the player left) back into a request. Safe to repeat: a second ask changes nothing. Someone the
 * admin invited by email (to their verified address) joins at once, and the invite is used up.
 * Anyone joins a public league at once (#529), and a private one too unless its admin approves
 * players (#713). Someone who was in or asked before still needs the admin's yes in a private
 * league, so a removed player can't walk back in with the link.
 */
export const requestToJoin = (
  db: Database,
  { inviteCode, userId, now }: { inviteCode: string; userId: string; now: Date },
): Promise<JoinRequestResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({
        id: pools.id,
        seasonId: pools.seasonId,
        visibility: pools.visibility,
        joinApproval: pools.joinApproval,
      })
      .from(pools)
      // A competition league keeps an invite code but is never joined with it (#450).
      .where(and(eq(pools.inviteCode, inviteCode), eq(pools.kind, 'private')));
    if (!pool) return { status: 'not-found' };

    const [existing] = await tx
      .select({ id: memberships.id, status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.poolId, pool.id), eq(memberships.userId, userId)));
    if (existing?.status === 'active') return { status: 'member', poolId: pool.id };
    if (await isSeasonFinished(tx, pool.seasonId)) return { status: 'closed', poolId: pool.id };

    const emailInviteId = await findEmailInviteFor(tx, pool.id, userId);
    const atOnce =
      emailInviteId !== undefined ||
      pool.visibility === 'public' ||
      (!pool.joinApproval && existing === undefined);
    if (existing?.status === 'pending' && !atOnce) {
      return { status: 'pending', poolId: pool.id };
    }

    const status = atOnce ? 'active' : 'pending';
    const joinedAt = status === 'active' ? now : null;
    if (existing) {
      // Came back after leaving: the old row (and its past points) waits for approval again.
      await tx
        .update(memberships)
        .set({ status, role: 'player', joinedAt, leftAt: null, updatedAt: now })
        .where(eq(memberships.id, existing.id));
    } else {
      await tx
        .insert(memberships)
        .values({ poolId: pool.id, userId, status, joinedAt, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    if (!atOnce) return { status: 'requested', poolId: pool.id };
    if (emailInviteId !== undefined) {
      await tx.delete(poolEmailInvites).where(eq(poolEmailInvites.id, emailInviteId));
    }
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
 * in this pool (already answered, or someone else's pool), or when approving one after the pool's
 * season is over.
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
  if (approve && (await isPoolSeasonFinished(db, poolId))) return false;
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

/**
 * A pool's invite code, for its admins to share. Callers check the person runs the pool. A
 * competition league's code is never shown (#450).
 */
export const findInviteCode = async (db: Database, poolId: string) => {
  const [row] = await db
    .select({ inviteCode: pools.inviteCode })
    .from(pools)
    .where(and(eq(pools.id, poolId), eq(pools.kind, 'private')));
  return row?.inviteCode;
};

/** How new players get in: anyone at once, anyone with the invite at once, or after approval. */
export type JoinMode = 'public' | 'link' | 'approval';

/** How new players join a league someone made, to say so next to its invite link (#713). */
export const findJoinMode = async (db: Database, poolId: string): Promise<JoinMode | undefined> => {
  const [row] = await db
    .select({ visibility: pools.visibility, joinApproval: pools.joinApproval })
    .from(pools)
    .where(and(eq(pools.id, poolId), eq(pools.kind, 'private')));
  if (!row) return undefined;
  if (row.visibility === 'public') return 'public';
  return row.joinApproval ? 'approval' : 'link';
};
