import { and, asc, eq, sql } from 'drizzle-orm';

import { memberships } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * Active players of a pool, alphabetically by the name others see: the user's name, or the
 * imported placeholder name for rows nobody has claimed yet.
 */
export const listActiveMembers = (db: Database, poolId: string) => {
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
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${displayName})`), asc(memberships.id));
};

export type ActiveMember = Awaited<ReturnType<typeof listActiveMembers>>[number];
