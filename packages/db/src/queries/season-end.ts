import { isSeasonOver, poolRecap } from '@kickoff/core';
import { and, asc, eq, gt, max, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { seasonEndEmailsSent } from '../schema/reminders.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { listSeasonRounds } from './results.ts';

import type { Database } from '../database.ts';
import type { PoolRecap, RecapRow } from '@kickoff/core';

/**
 * A season that ended longer ago than this never sends recap emails: when the feature first goes
 * live, or after an outage, nobody gets an email about a season that is long over.
 */
const FRESH_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/** Whether every match of the season is played (or cancelled) and every round has locked. */
export const isSeasonFinished = async (db: Database, seasonId: string): Promise<boolean> =>
  isSeasonOver(await listSeasonRounds(db, seasonId));

/**
 * A pool's table rows for every scored round, as the recap needs them. Only revealed rounds have
 * rows, so no sealed pick is read.
 */
export const listRecapRows = async (db: Database, poolId: string): Promise<RecapRow[]> => {
  const rows = await db
    .select({
      roundNumber: rounds.number,
      membershipId: roundStandings.membershipId,
      name: users.name,
      placeholderName: memberships.placeholderName,
      rank: roundStandings.rank,
      totalPoints: roundStandings.totalPoints,
      correct: roundStandings.correct,
      exact: roundStandings.exact,
      wrong: roundStandings.wrong,
      missed: roundStandings.missed,
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(eq(roundStandings.poolId, poolId));
  return rows.map(({ name, placeholderName, ...row }) => ({
    ...row,
    name: name ?? placeholderName ?? 'A player',
  }));
};

/** A pool's recap, with exact scores counted when the league reads scores. */
export const loadPoolRecap = async (db: Database, poolId: string): Promise<PoolRecap> => {
  const [rows, [rules]] = await Promise.all([
    listRecapRows(db, poolId),
    db
      .select({ pickStyle: poolRules.pickStyle })
      .from(poolRules)
      .where(eq(poolRules.poolId, poolId)),
  ]);
  return poolRecap(rows, rules?.pickStyle ?? 'score');
};

/** A pool whose season just ended, with the players still owed the recap email. */
export interface SeasonEndPool {
  readonly poolId: string;
  readonly poolName: string;
  readonly seasonName: string;
  readonly roundLabel: string;
  readonly recap: PoolRecap;
  /** Active players with an account, not sent the email yet, who hadn't turned recaps off (#600). */
  readonly players: readonly {
    readonly membershipId: string;
    readonly email: string;
  }[];
}

/**
 * Pools owed season-end recap emails: their season is over, its last match was played in the
 * last week, and the pool's table includes the season's last round, so the recap is final.
 */
export const listSeasonEndPools = async (db: Database, now: Date): Promise<SeasonEndPool[]> => {
  const since = new Date(now.getTime() - FRESH_FOR_MS);
  const recent = await db
    .select({ seasonId: rounds.seasonId })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(eq(matches.status, 'finished'))
    .groupBy(rounds.seasonId)
    .having(gt(max(matches.kickoffAt), since));

  const result: SeasonEndPool[] = [];
  for (const { seasonId } of recent) {
    const seasonRounds = await listSeasonRounds(db, seasonId);
    if (!isSeasonOver(seasonRounds)) continue;
    const lastRound = seasonRounds
      .filter((round) => round.matches.some((match) => match.status === 'finished'))
      .at(-1);
    if (!lastRound) continue;

    const seasonPools = await db
      .select({
        poolId: pools.id,
        poolName: pools.name,
        seasonName: seasons.name,
        roundLabel: competitions.roundLabel,
      })
      .from(pools)
      .innerJoin(seasons, eq(seasons.id, pools.seasonId))
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .where(eq(pools.seasonId, seasonId))
      .orderBy(asc(pools.id));

    for (const pool of seasonPools) {
      const [scored] = await db
        .select({ roundId: roundStandings.roundId })
        .from(roundStandings)
        .where(
          and(eq(roundStandings.poolId, pool.poolId), eq(roundStandings.roundId, lastRound.id)),
        )
        .limit(1);
      if (!scored) continue;

      const players = await db
        .select({ membershipId: memberships.id, email: users.email })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(
          and(
            eq(memberships.poolId, pool.poolId),
            eq(memberships.status, 'active'),
            eq(users.weeklyRecap, true),
            sql`not exists (
              select 1 from ${seasonEndEmailsSent}
              where ${seasonEndEmailsSent.membershipId} = ${memberships.id}
            )`,
          ),
        )
        .orderBy(asc(memberships.id));
      if (players.length === 0) continue;

      result.push({ ...pool, recap: await loadPoolRecap(db, pool.poolId), players });
    }
  }
  return result;
};

/** Claims a player's season-end email before it is sent. False when another run already did. */
export const claimSeasonEndEmail = async (
  db: Database,
  { membershipId, now }: { membershipId: string; now: Date },
): Promise<boolean> => {
  const claimed = await db
    .insert(seasonEndEmailsSent)
    .values({ membershipId, sentAt: now })
    .onConflictDoNothing()
    .returning({ membershipId: seasonEndEmailsSent.membershipId });
  return claimed.length > 0;
};

/** Gives a claim back after the email failed to send, so the next run tries again. */
export const releaseSeasonEndEmail = async (
  db: Database,
  { membershipId }: { membershipId: string },
): Promise<void> => {
  await db.delete(seasonEndEmailsSent).where(eq(seasonEndEmailsSent.membershipId, membershipId));
};

/** Whether the pool's season is over, for the pages and the join checks. */
export const isPoolSeasonFinished = async (db: Database, poolId: string): Promise<boolean> => {
  const [pool] = await db
    .select({ seasonId: pools.seasonId })
    .from(pools)
    .where(eq(pools.id, poolId));
  return pool ? isSeasonFinished(db, pool.seasonId) : false;
};
