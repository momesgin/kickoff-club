import { and, asc, eq, gt, sql } from 'drizzle-orm';

import { memberships } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * Active players of a pool, alphabetically by the name others see: the user's name, or the
 * imported placeholder name for rows nobody has claimed yet. `withStartingPoints` keeps only the
 * players an admin gave starting points, for the Table's card, so a big league isn't read whole
 * (#449).
 */
export const listActiveMembers = (
  db: Database,
  poolId: string,
  { withStartingPoints = false }: { withStartingPoints?: boolean } = {},
) => {
  const displayName = sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`;

  return db
    .select({
      membershipId: memberships.id,
      userId: memberships.userId,
      displayName,
      role: memberships.role,
      isPlaceholder: sql<boolean>`${memberships.userId} is null`,
      startingPoints: memberships.startingPoints,
    })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(
      and(
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        withStartingPoints ? gt(memberships.startingPoints, 0) : undefined,
      ),
    )
    .orderBy(asc(sql`lower(${displayName})`), asc(memberships.id));
};

export type ActiveMember = Awaited<ReturnType<typeof listActiveMembers>>[number];
