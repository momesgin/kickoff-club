import { and, asc, eq, sql } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';

import type { Database } from '../database.ts';

/**
 * The pools a person plays in, with what the profile's League section says about each: the
 * season, how many active players, the person's role and the scoring rules.
 */
export const listPoolSummaries = (db: Database, userId: string) => {
  const playerCount = sql<number>`(
    select count(*)::int from ${memberships} as others
    where others.pool_id = ${pools.id} and others.status = 'active'
  )`;

  return db
    .select({
      poolId: pools.id,
      poolName: pools.name,
      competitionName: competitions.name,
      seasonName: seasons.name,
      role: memberships.role,
      playerCount,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
    })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${pools.name})`), asc(pools.id));
};

export type PoolSummary = Awaited<ReturnType<typeof listPoolSummaries>>[number];
