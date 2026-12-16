import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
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
  const imported = db
    .select({ membershipId: picks.membershipId, count: sql<number>`count(*)`.as('count') })
    .from(picks)
    .where(eq(picks.source, 'import'))
    .groupBy(picks.membershipId)
    .as('imported');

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
      importedPicks: sql<number>`coalesce(${imported.count}, 0)`.mapWith(Number),
    })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .leftJoin(latestPoints, eq(latestPoints.membershipId, memberships.id))
    .leftJoin(imported, eq(imported.membershipId, memberships.id))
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

/** What `leavePool` did. The admin can't leave: they hand the pool over or delete it first. */
export type LeavePoolResult = 'left' | 'admin' | 'not-member';

/**
 * A player leaves the pool themselves (#438). Like Remove, the row stays, marked left, so their
 * past points stay on the table, and the invite link lets them join again.
 */
export const leavePool = async (
  db: Database,
  { poolId, userId, now }: { poolId: string; userId: string; now: Date },
): Promise<LeavePoolResult> => {
  const member = and(
    eq(memberships.poolId, poolId),
    eq(memberships.userId, userId),
    eq(memberships.status, 'active'),
  );
  const rows = await db
    .update(memberships)
    .set({ status: 'left', role: 'player', leftAt: now, updatedAt: now })
    .where(and(member, ne(memberships.role, 'admin')))
    .returning({ id: memberships.id });
  if (rows.length > 0) return 'left';
  const [admin] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(member, eq(memberships.role, 'admin')));
  return admin ? 'admin' : 'not-member';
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

/** An imported row of this pool that nobody has been merged into yet. */
const placeholderOf = (poolId: string, membershipId: string) =>
  and(eq(memberships.id, membershipId), eq(memberships.poolId, poolId), isNull(memberships.userId));

/** Renames an imported row, for example to match how the player is known now. */
export const renamePlaceholder = async (
  db: Database,
  {
    poolId,
    membershipId,
    name,
    now,
  }: { poolId: string; membershipId: string; name: string; now: Date },
): Promise<boolean> => {
  const rows = await db
    .update(memberships)
    .set({ placeholderName: name, updatedAt: now })
    .where(placeholderOf(poolId, membershipId))
    .returning({ id: memberships.id });
  return rows.length > 0;
};

/**
 * Deletes an imported row with its picks and points, for a name that was read wrongly or a player
 * who never really played. The caller rescores the pool, because everyone's rank can move.
 */
export const deletePlaceholder = async (
  db: Database,
  { poolId, membershipId }: { poolId: string; membershipId: string },
): Promise<boolean> => {
  const rows = await db
    .delete(memberships)
    .where(placeholderOf(poolId, membershipId))
    .returning({ id: memberships.id });
  return rows.length > 0;
};

/**
 * Merges an imported row into a player who joined: the imported picks move to the player's own
 * row and the imported row goes. Only imported picks move. They were never sealed, so nothing ties
 * them to a row; a sealed pick names its row inside the seal and has to stay where it is. Where
 * the player already has a pick for the same match, theirs wins. Returns how many picks moved, or
 * null when either row isn't what it should be. The caller rescores the pool.
 */
export const mergePlaceholder = (
  db: Database,
  {
    poolId,
    placeholderId,
    intoMembershipId,
  }: { poolId: string; placeholderId: string; intoMembershipId: string },
): Promise<number | null> =>
  db.transaction(async (tx) => {
    const [placeholder] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(placeholderOf(poolId, placeholderId))
      .for('update');
    const [into] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(activePerson(poolId, intoMembershipId))
      .for('update');
    if (!placeholder || !into) return null;

    const moved = await tx
      .update(picks)
      .set({ membershipId: into.id, updatedAt: sql`now()` })
      .where(
        and(
          eq(picks.membershipId, placeholder.id),
          isNull(picks.ciphertext),
          sql`not exists (select 1 from picks as own where own.membership_id = ${into.id} and own.match_id = ${sql.identifier('picks')}.${sql.identifier('match_id')})`,
        ),
      )
      .returning({ id: picks.id });
    // Its standings rows and any picks left behind go with it.
    await tx.delete(memberships).where(eq(memberships.id, placeholder.id));
    return moved.length;
  });

/**
 * Removes a member's imported picks, so the admin can import the right ones again (#301). Picks
 * the player made in the app stay. Returns how many went and their round numbers, or null when
 * the row isn't in this pool or has no imported picks. The caller rescores the pool.
 */
export const removeImportedPicks = (
  db: Database,
  { poolId, membershipId }: { poolId: string; membershipId: string },
): Promise<{ picks: number; rounds: number[] } | null> =>
  db.transaction(async (tx) => {
    const [member] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.id, membershipId), eq(memberships.poolId, poolId)))
      .for('update');
    if (!member) return null;
    const removed = await tx
      .delete(picks)
      .where(and(eq(picks.membershipId, member.id), eq(picks.source, 'import')))
      .returning({ matchId: picks.matchId });
    if (removed.length === 0) return null;
    const numbers = await tx
      .selectDistinct({ number: rounds.number })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .where(
        inArray(
          matches.id,
          removed.map((pick) => pick.matchId),
        ),
      );
    return {
      picks: removed.length,
      rounds: numbers.map((row) => row.number).sort((a, b) => a - b),
    };
  });
