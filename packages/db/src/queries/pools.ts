import { and, asc, desc, eq, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';

import type { Database } from '../database.ts';

/**
 * The pools a person plays in, with what the profile's League section says about each: the
 * season, how many active players, the person's role and the scoring rules. Also the competition's
 * slug and the version of the pool's uploaded logo (null for the competition's default), for the
 * pool's logo.
 */
export const listPoolSummaries = async (db: Database, userId: string) => {
  const playerCount = sql<number>`(
    select count(*)::int from ${memberships} as others
    where others.pool_id = ${pools.id} and others.status = 'active'
  )`;

  const rows = await db
    .select({
      poolId: pools.id,
      poolName: pools.name,
      poolKind: pools.kind,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      seasonName: seasons.name,
      role: memberships.role,
      playerCount,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
      logoUpdatedAt: poolLogos.updatedAt,
    })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(poolLogos, eq(poolLogos.poolId, pools.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${pools.name})`), asc(pools.id));
  return rows.map(({ logoUpdatedAt, ...row }) => ({
    ...row,
    logoVersion: logoUpdatedAt === null ? null : String(logoUpdatedAt.getTime()),
  }));
};

export type PoolSummary = Awaited<ReturnType<typeof listPoolSummaries>>[number];

/**
 * Where a person stands in each of their pools after the latest scored round: place, points and
 * whether the place is shared. Pools with no scored round yet are left out.
 */
export const listMyPlaces = (db: Database, userId: string) => {
  const shared = sql<boolean>`exists (
    select 1 from ${roundStandings} as others
    where others.round_id = ${roundStandings.roundId}
      and others.pool_id = ${roundStandings.poolId}
      and others.rank = ${roundStandings.rank}
      and others.membership_id <> ${roundStandings.membershipId}
  )`;

  return db
    .selectDistinctOn([roundStandings.membershipId], {
      poolId: roundStandings.poolId,
      rank: roundStandings.rank,
      totalPoints: roundStandings.totalPoints,
      shared,
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .orderBy(roundStandings.membershipId, desc(rounds.number));
};

export type MyPlace = Awaited<ReturnType<typeof listMyPlaces>>[number];
