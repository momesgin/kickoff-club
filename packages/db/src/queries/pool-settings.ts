import { and, asc, eq, gte, isNotNull } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { poolRules, pools } from '../schema/pools.ts';

import type { Database } from '../database.ts';

/**
 * What Manage › Settings shows: the pool's name and prize note, its competition, its rules, and
 * when the rules lock (the first counting round's deadline) or locked.
 */
export const findPoolSettings = async (db: Database, poolId: string) => {
  const [pool] = await db
    .select({
      name: pools.name,
      prizeNote: pools.prizeNote,
      visibility: pools.visibility,
      joinApproval: pools.joinApproval,
      seasonId: pools.seasonId,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      seasonName: seasons.name,
      roundLabel: competitions.roundLabel,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
      startsFromRoundId: poolRules.startsFromRoundId,
    })
    .from(pools)
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(eq(pools.id, poolId));
  if (!pool) return null;

  const startsFrom =
    pool.startsFromRoundId === null
      ? null
      : ((
          await db
            .select({ number: rounds.number })
            .from(rounds)
            .where(eq(rounds.id, pool.startsFromRoundId))
        )[0]?.number ?? null);
  // The first round that counts; its deadline locks the rules.
  const [firstRound] = await db
    .select({ number: rounds.number, lockedAt: rounds.lockedAt })
    .from(rounds)
    .where(and(eq(rounds.seasonId, pool.seasonId), gte(rounds.number, startsFrom ?? 1)))
    .orderBy(asc(rounds.number))
    .limit(1);
  const [locked] = await db
    .select({ number: rounds.number })
    .from(rounds)
    .where(
      and(
        eq(rounds.seasonId, pool.seasonId),
        gte(rounds.number, startsFrom ?? 1),
        isNotNull(rounds.lockedAt),
      ),
    )
    .limit(1);

  const { seasonId: _seasonId, startsFromRoundId: _startsFromRoundId, ...settings } = pool;
  return {
    ...settings,
    startsFrom,
    firstRound: firstRound?.number ?? null,
    rulesLocked: locked !== undefined,
  };
};

export type PoolSettings = NonNullable<Awaited<ReturnType<typeof findPoolSettings>>>;

/**
 * Renames a pool, changes its prize note, or sets who can join (#531, #713). The admin only; callers
 * check. A competition league can't be made public: the database refuses it.
 */
export const updatePoolDetails = async (
  db: Database,
  {
    poolId,
    now,
    ...changes
  }: {
    poolId: string;
    now: Date;
    name?: string;
    prizeNote?: string | null;
    visibility?: 'private' | 'public';
    joinApproval?: boolean;
  },
): Promise<boolean> => {
  const rows = await db
    .update(pools)
    .set({ ...changes, updatedAt: now })
    .where(eq(pools.id, poolId))
    .returning({ id: pools.id });
  return rows.length > 0;
};
