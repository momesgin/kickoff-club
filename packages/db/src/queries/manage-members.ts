import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql, sum } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { isSeasonFinished } from './season-end.ts';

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
      totalPoints:
        sql<number>`coalesce(${latestPoints.totalPoints}, ${memberships.startingPoints})`.mapWith(
          Number,
        ),
      startingPoints: memberships.startingPoints,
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

/**
 * Whether the pool's first counted round has locked: from then on, starting points (#443) can't
 * change and no placeholder can be added. Same test as the rules lock in Manage › Settings.
 */
const firstRoundLocked = (poolId: string) => sql<boolean>`exists (
  select 1
  from ${pools} p
  join ${poolRules} pr on pr.pool_id = p.id
  left join ${rounds} first_round on first_round.id = pr.starts_from_round_id
  join ${rounds} r on r.season_id = p.season_id
  where p.id = ${poolId}
    and r.locked_at is not null
    and r.number >= coalesce(first_round.number, 1)
)`;

/**
 * Whether the pool's first counted round has locked, so starting points can't change any more:
 * the import (#444) is closed then too.
 */
export const isFirstRoundLocked = async (db: Database, poolId: string): Promise<boolean> => {
  const [row] = await db
    .select({ locked: firstRoundLocked(poolId) })
    .from(pools)
    .where(eq(pools.id, poolId));
  return row?.locked ?? true;
};

/** What `setStartingPoints` did: the points before and after, or why nothing changed. */
export type SetStartingPointsResult =
  { readonly from: number; readonly to: number } | 'locked' | 'not-member';

/**
 * Sets an active player's or placeholder's starting points (#443): the points they bring from
 * before the pool's first counted round. Admins and co-admins may (callers check). Refused once
 * that round has locked. A database trigger marks the pool to be scored again.
 */
export const setStartingPoints = (
  db: Database,
  {
    poolId,
    membershipId,
    points,
    now,
  }: { poolId: string; membershipId: string; points: number; now: Date },
): Promise<SetStartingPointsResult> =>
  db.transaction(async (tx) => {
    const [member] = await tx
      .select({ startingPoints: memberships.startingPoints, locked: firstRoundLocked(poolId) })
      .from(memberships)
      .where(
        and(
          eq(memberships.id, membershipId),
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'active'),
        ),
      )
      .for('update', { of: memberships });
    if (!member) return 'not-member';
    if (member.locked) return 'locked';
    if (member.startingPoints !== points) {
      await tx
        .update(memberships)
        .set({ startingPoints: points, updatedAt: now })
        .where(eq(memberships.id, membershipId));
    }
    return { from: member.startingPoints, to: points };
  });

/**
 * The points the app counted from each member's picks so far, without their starting points.
 * Added up from the rounds, not read from a total: a saved total can still hold the starting
 * points from before the last change. A member with no scored round is left out.
 */
export const countedPoints = async (
  db: Database,
  poolId: string,
  membershipIds: readonly string[],
): Promise<ReadonlyMap<string, number>> => {
  if (membershipIds.length === 0) return new Map();
  const rows = await db
    .select({
      membershipId: roundStandings.membershipId,
      points: sum(roundStandings.roundPoints).mapWith(Number),
    })
    .from(roundStandings)
    .where(
      and(
        eq(roundStandings.poolId, poolId),
        inArray(roundStandings.membershipId, [...membershipIds]),
      ),
    )
    .groupBy(roundStandings.membershipId);
  return new Map(rows.map((row) => [row.membershipId, row.points]));
};

/** What `setTotalPoints` did: the total before and after, or why nothing changed. */
export type SetTotalPointsResult =
  | { readonly from: number; readonly to: number }
  /** The app has counted more than that already, from the player's picks. */
  | { readonly counted: number }
  | 'not-open'
  | 'not-member';

/**
 * Sets what an active player's or placeholder's total should be now (#666), at any time, for a
 * home/away league: some of its players still pick outside the app. The change goes into their
 * starting points, so what the app counted from their picks stays, and later rounds add to the
 * new total. Admins and co-admins may (callers check). Refused in a score league, where every
 * point comes from the app once it starts. A database trigger marks the pool to be scored again.
 */
export const setTotalPoints = (
  db: Database,
  {
    poolId,
    membershipId,
    total,
    now,
  }: { poolId: string; membershipId: string; total: number; now: Date },
): Promise<SetTotalPointsResult> =>
  db.transaction(async (tx) => {
    const [member] = await tx
      .select({ startingPoints: memberships.startingPoints, pickStyle: poolRules.pickStyle })
      .from(memberships)
      .innerJoin(poolRules, eq(poolRules.poolId, memberships.poolId))
      .where(
        and(
          eq(memberships.id, membershipId),
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'active'),
        ),
      )
      .for('update', { of: memberships });
    if (!member) return 'not-member';
    if (member.pickStyle !== 'home_away') return 'not-open';
    const counted = (await countedPoints(tx, poolId, [membershipId])).get(membershipId) ?? 0;
    if (total < counted) return { counted };
    const startingPoints = total - counted;
    if (startingPoints !== member.startingPoints) {
      await tx
        .update(memberships)
        .set({ startingPoints, updatedAt: now })
        .where(eq(memberships.id, membershipId));
    }
    return { from: member.startingPoints + counted, to: total };
  });

/** What `addPlaceholder` did: the new row's id, or why nothing was added. */
export type AddPlaceholderResult = { readonly membershipId: string } | 'locked' | 'no-pool';

/**
 * Adds a player who isn't on the app yet, with only a name and starting points (#443). They show
 * on the table, and a person who joins later is merged into the row. The admin's alone (callers
 * check), and only until the pool's first counted round locks.
 */
export const addPlaceholder = (
  db: Database,
  { poolId, name, points, now }: { poolId: string; name: string; points: number; now: Date },
): Promise<AddPlaceholderResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({ locked: firstRoundLocked(poolId) })
      .from(pools)
      .where(eq(pools.id, poolId));
    if (!pool) return 'no-pool';
    if (pool.locked) return 'locked';
    const [row] = await tx
      .insert(memberships)
      .values({
        poolId,
        placeholderName: name,
        startingPoints: points,
        role: 'player',
        status: 'active',
        joinedAt: now,
      })
      .returning({ id: memberships.id });
    return row ? { membershipId: row.id } : 'no-pool';
  });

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
 * What `leavePool` did. The admin can't leave: they hand the pool over or delete it first. Nobody
 * can leave a competition league like EPL before its season ends (#450).
 */
export type LeavePoolResult = 'left' | 'admin' | 'competition' | 'not-member';

/**
 * A player leaves the pool themselves (#438). Like Remove, the row stays, marked left, so their
 * past points stay on the table, and the invite link lets them join again.
 */
export const leavePool = async (
  db: Database,
  { poolId, userId, now }: { poolId: string; userId: string; now: Date },
): Promise<LeavePoolResult> => {
  const [pool] = await db
    .select({ kind: pools.kind, seasonId: pools.seasonId })
    .from(pools)
    .where(eq(pools.id, poolId));
  if (pool?.kind === 'competition' && !(await isSeasonFinished(db, pool.seasonId))) {
    const [member] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.poolId, poolId),
          eq(memberships.userId, userId),
          eq(memberships.status, 'active'),
        ),
      );
    return member ? 'competition' : 'not-member';
  }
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

/** A placeholder of this pool (a player not on the app yet) that nobody has been merged into. */
const placeholderOf = (poolId: string, membershipId: string) =>
  and(eq(memberships.id, membershipId), eq(memberships.poolId, poolId), isNull(memberships.userId));

/** Renames a placeholder, for example to match how the player is known now. */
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
 * Deletes a placeholder with its points, for a name that was read wrongly or a player who never
 * really played. The caller rescores the pool, because everyone's rank can move.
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
 * Merges a placeholder into a player who joined: the placeholder's starting points (when it has
 * some) move to the player's row, and the placeholder goes. Placeholders have no picks since the
 * import makes starting points (#444). False when either row isn't what it should be. The caller
 * rescores the pool.
 */
export const mergePlaceholder = (
  db: Database,
  {
    poolId,
    placeholderId,
    intoMembershipId,
  }: { poolId: string; placeholderId: string; intoMembershipId: string },
): Promise<boolean> =>
  db.transaction(async (tx) => {
    const [placeholder] = await tx
      .select({ id: memberships.id, startingPoints: memberships.startingPoints })
      .from(memberships)
      .where(placeholderOf(poolId, placeholderId))
      .for('update');
    const [into] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(activePerson(poolId, intoMembershipId))
      .for('update');
    if (!placeholder || !into) return false;

    // The person carries on from the placeholder's starting points (#443), if it had any.
    if (placeholder.startingPoints > 0) {
      await tx
        .update(memberships)
        .set({ startingPoints: placeholder.startingPoints, updatedAt: sql`now()` })
        .where(eq(memberships.id, into.id));
    }
    // Its standings rows go with it.
    await tx.delete(memberships).where(eq(memberships.id, placeholder.id));
    return true;
  });
