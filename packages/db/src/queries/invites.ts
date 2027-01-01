import { and, asc, count, eq } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';
import type { PickStyle } from '@kickoff/core';

/**
 * What someone sees from an invite link: who runs the pool and its rules. Nothing about the
 * players or their picks.
 */
export interface PoolInvite {
  readonly poolId: string;
  readonly poolName: string;
  /** The display name of the pool's admin, or null if the pool has no active admin. */
  readonly adminName: string | null;
  readonly playerCount: number;
  readonly competitionName: string;
  readonly seasonName: string;
  /** What the competition calls a round: "Matchweek", "Round", "Gameweek". */
  readonly roundLabel: string;
  /** The number of the first round that counts, or null for the whole season. */
  readonly startsFromRound: number | null;
  readonly pickStyle: PickStyle;
  readonly pointsPerCorrectPick: number;
  /** The admin's prize note, shown to signed-in visitors before they ask to join. */
  readonly prizeNote: string | null;
  /** The competition's slug, for the pool's default logo. */
  readonly competitionSlug: string;
  /** The version of the pool's uploaded logo, or null when it shows the default. */
  readonly logoVersion: string | null;
  /** The pool's season is over, so nobody new can join. */
  readonly seasonOver: boolean;
  /** Anyone can join at once, with no wait for the admin (#529). */
  readonly isPublic: boolean;
  /** The admin approves each new player (#713). Off, the link lets them in at once. */
  readonly needsApproval: boolean;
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
      seasonId: pools.seasonId,
      poolName: pools.name,
      visibility: pools.visibility,
      joinApproval: pools.joinApproval,
      prizeNote: pools.prizeNote,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      seasonName: seasons.name,
      roundLabel: competitions.roundLabel,
      startsFromRound: rounds.number,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      logoUpdatedAt: poolLogos.updatedAt,
    })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(poolRules, eq(poolRules.poolId, pools.id))
    .leftJoin(rounds, eq(rounds.id, poolRules.startsFromRoundId))
    .leftJoin(poolLogos, eq(poolLogos.poolId, pools.id))
    // A competition league keeps an invite code but is never joined with it (#450).
    .where(and(eq(pools.inviteCode, inviteCode), eq(pools.kind, 'private')));
  if (!pool) return null;

  const active = and(eq(memberships.poolId, pool.id), eq(memberships.status, 'active'));
  const [[players], [admin], seasonOver] = await Promise.all([
    db.select({ total: count() }).from(memberships).where(active),
    db
      .select({ name: users.name })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(active, eq(memberships.role, 'admin')))
      // The longest-serving admin speaks for the pool if there is ever more than one.
      .orderBy(asc(memberships.joinedAt), asc(memberships.id))
      .limit(1),
    isSeasonFinished(db, pool.seasonId),
  ]);

  return {
    poolId: pool.id,
    poolName: pool.poolName,
    adminName: admin?.name ?? null,
    playerCount: players?.total ?? 0,
    competitionName: pool.competitionName,
    seasonName: pool.seasonName,
    roundLabel: pool.roundLabel,
    startsFromRound: pool.startsFromRound,
    pickStyle: pool.pickStyle ?? 'score',
    pointsPerCorrectPick: pool.pointsPerCorrectPick ?? 1,
    prizeNote: pool.prizeNote,
    competitionSlug: pool.competitionSlug,
    logoVersion: pool.logoUpdatedAt === null ? null : String(pool.logoUpdatedAt.getTime()),
    seasonOver,
    isPublic: pool.visibility === 'public',
    needsApproval: pool.visibility === 'private' && pool.joinApproval,
  };
};

/**
 * Whether an invite code is the pool's current one, so someone holding the invite link can see
 * the pool's logo before they join. A code from another pool, or an old one, says no.
 */
export const isPoolInviteCode = async (
  db: Database,
  poolId: string,
  inviteCode: string,
): Promise<boolean> => {
  const [pool] = await db
    .select({ id: pools.id })
    .from(pools)
    .where(and(eq(pools.id, poolId), eq(pools.inviteCode, inviteCode), eq(pools.kind, 'private')));
  return pool !== undefined;
};
