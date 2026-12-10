import { and, asc, desc, eq, isNotNull, ne, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * Everyone on a pool's table for its admins: active players first, then those who left (their
 * past points stay). Names and points only; join requests are listed separately.
 */
export const listPoolMembers = async (db: Database, poolId: string) => {
  const name = sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`;
  const latestPoints = db
    .selectDistinctOn([roundStandings.membershipId], {
      membershipId: roundStandings.membershipId,
      totalPoints: roundStandings.totalPoints,
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .where(eq(roundStandings.poolId, poolId))
    .orderBy(roundStandings.membershipId, desc(rounds.number))
    .as('latest_points');

  return db
    .select({
      membershipId: memberships.id,
      userId: memberships.userId,
      name,
      role: memberships.role,
      status: memberships.status,
      joinedAt: memberships.joinedAt,
      leftAt: memberships.leftAt,
      totalPoints: sql<number>`coalesce(${latestPoints.totalPoints}, 0)`.mapWith(Number),
    })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .leftJoin(latestPoints, eq(latestPoints.membershipId, memberships.id))
    .where(and(eq(memberships.poolId, poolId), ne(memberships.status, 'pending')))
    .orderBy(
      asc(sql`${memberships.status} = 'left'`),
      asc(sql`lower(${name})`),
      asc(memberships.id),
    );
};

export type PoolMember = Awaited<ReturnType<typeof listPoolMembers>>[number];

/** An active, signed-up member of this pool (not a placeholder), with the role given. */
const activePerson = (poolId: string, membershipId: string) =>
  and(
    eq(memberships.id, membershipId),
    eq(memberships.poolId, poolId),
    eq(memberships.status, 'active'),
    isNotNull(memberships.userId),
  );

/**
 * Makes a player a co-admin, or a co-admin a player again. Only the admin may (callers check).
 * False when the member isn't an active person in this pool, or is the admin.
 */
export const setCoAdmin = async (
  db: Database,
  {
    poolId,
    membershipId,
    coAdmin,
    now,
  }: { poolId: string; membershipId: string; coAdmin: boolean; now: Date },
): Promise<boolean> => {
  const rows = await db
    .update(memberships)
    .set({ role: coAdmin ? 'co_admin' : 'player', updatedAt: now })
    .where(
      and(
        activePerson(poolId, membershipId),
        eq(memberships.role, coAdmin ? 'player' : 'co_admin'),
      ),
    )
    .returning({ id: memberships.id });
  return rows.length > 0;
};

/**
 * Removes someone from the pool: their row stays, marked left, so past points stay on the table.
 * The admin can remove players and co-admins; a co-admin, players only. Nobody removes the admin.
 */
export const removeMember = async (
  db: Database,
  {
    poolId,
    membershipId,
    by,
    now,
  }: { poolId: string; membershipId: string; by: 'admin' | 'co_admin'; now: Date },
): Promise<boolean> => {
  const removable = by === 'admin' ? ne(memberships.role, 'admin') : eq(memberships.role, 'player');
  const rows = await db
    .update(memberships)
    .set({ status: 'left', role: 'player', leftAt: now, updatedAt: now })
    .where(and(activePerson(poolId, membershipId), removable))
    .returning({ id: memberships.id });
  return rows.length > 0;
};

/**
 * Hands the pool to another active player: they become the admin and the old admin a co-admin,
 * so they can still help. A pool has one admin at a time.
 */
export const handOverAdmin = (
  db: Database,
  {
    poolId,
    fromUserId,
    toMembershipId,
    now,
  }: { poolId: string; fromUserId: string; toMembershipId: string; now: Date },
): Promise<boolean> =>
  db.transaction(async (tx) => {
    const [from] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.poolId, poolId),
          eq(memberships.userId, fromUserId),
          eq(memberships.status, 'active'),
          eq(memberships.role, 'admin'),
        ),
      )
      .for('update');
    const [to] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(activePerson(poolId, toMembershipId))
      .for('update');
    if (!from || !to || from.id === to.id) return false;

    await tx
      .update(memberships)
      .set({ role: 'co_admin', updatedAt: now })
      .where(eq(memberships.id, from.id));
    await tx
      .update(memberships)
      .set({ role: 'admin', updatedAt: now })
      .where(eq(memberships.id, to.id));
    return true;
  });
