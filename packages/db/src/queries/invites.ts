import { and, asc, count, eq } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/** What someone sees before signing in from an invite link. Nothing about the players' picks. */
export interface PoolInvite {
  readonly poolName: string;
  /** The display name of the pool's admin, or null if the pool has no active admin. */
  readonly adminName: string | null;
  readonly playerCount: number;
  readonly competitionName: string;
  readonly pickStyle: 'home_away' | 'home_draw_away';
}

/**
 * Looks up the pool behind an invite link. The code is the only secret (rotating it cancels old
 * links), so this returns only what the invite page shows: no emails, member names or picks.
 */
export const findPoolInvite = async (
  db: Database,
  inviteCode: string,
): Promise<PoolInvite | null> => {
  const [pool] = await db
    .select({
      id: pools.id,
      poolName: pools.name,
      competitionName: competitions.name,
      pickStyle: poolRules.pickStyle,
    })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(eq(pools.inviteCode, inviteCode));
  if (!pool) return null;

  const active = and(eq(memberships.poolId, pool.id), eq(memberships.status, 'active'));
  const [[players], [admin]] = await Promise.all([
    db.select({ total: count() }).from(memberships).where(active),
    db
      .select({ name: users.name })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(active, eq(memberships.role, 'admin')))
      // The longest-serving admin speaks for the pool if there is ever more than one.
      .orderBy(asc(memberships.joinedAt), asc(memberships.id))
      .limit(1),
  ]);

  return {
    poolName: pool.poolName,
    adminName: admin?.name ?? null,
    playerCount: players?.total ?? 0,
    competitionName: pool.competitionName,
    pickStyle: pool.pickStyle ?? 'home_away',
  };
};
