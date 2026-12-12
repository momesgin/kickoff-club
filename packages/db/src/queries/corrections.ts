import { and, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { rounds } from '../schema/competitions.ts';
import { resultCorrections } from '../schema/corrections.ts';
import { matches, results } from '../schema/matches.ts';
import { pools } from '../schema/pools.ts';
import { teams } from '../schema/teams.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { MatchStatus } from '@kickoff/core';

const homeTeams = alias(teams, 'correction_home_team');
const awayTeams = alias(teams, 'correction_away_team');

export type CorrectionKind = 'score' | 'postponed' | 'void';

export interface ResultCorrection {
  readonly matchId: string;
  readonly kind: CorrectionKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly reason: string;
  readonly feedScore: string | null;
  readonly correctedByName: string | null;
  readonly createdAt: Date;
}

/** A pool's corrections (#44), for some matches or all of them. */
export const listPoolCorrections = async (
  db: Database,
  poolId: string,
  matchIds?: readonly string[],
): Promise<ResultCorrection[]> => {
  if (matchIds?.length === 0) return [];
  return db
    .select({
      matchId: resultCorrections.matchId,
      kind: resultCorrections.kind,
      homeScore: resultCorrections.homeScore,
      awayScore: resultCorrections.awayScore,
      reason: resultCorrections.reason,
      feedScore: resultCorrections.feedScore,
      correctedByName: users.name,
      createdAt: resultCorrections.createdAt,
    })
    .from(resultCorrections)
    .leftJoin(users, eq(users.id, resultCorrections.correctedBy))
    .where(
      and(
        eq(resultCorrections.poolId, poolId),
        matchIds ? inArray(resultCorrections.matchId, [...matchIds]) : undefined,
      ),
    );
};

/**
 * A match as the pool sees it once its correction is applied: a corrected score makes it
 * finished with that score, postponed keeps its picks for later, and void scores nothing.
 */
export const applyCorrection = <
  T extends { status: MatchStatus; score?: { home: number; away: number } },
>(
  match: T,
  correction: Pick<ResultCorrection, 'kind' | 'homeScore' | 'awayScore'> | undefined,
): T => {
  if (!correction) return match;
  const { score: _feed, ...rest } = match;
  if (correction.kind === 'postponed') return { ...rest, status: 'postponed' } as T;
  if (correction.kind === 'void') return { ...rest, status: 'cancelled' } as T;
  if (correction.homeScore === null || correction.awayScore === null) return match;
  return {
    ...rest,
    status: 'finished',
    score: { home: correction.homeScore, away: correction.awayScore },
  } as T;
};

export interface SaveCorrectionInput {
  readonly poolId: string;
  readonly matchId: string;
  readonly kind: CorrectionKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly reason: string;
  readonly correctedBy: string;
  readonly now: Date;
}

/**
 * The match as the feed has it, with its teams' short names, if the pool may correct it: a match of the pool's season, in a
 * round past its deadline, that has kicked off. Null otherwise.
 */
export const findCorrectableMatch = async (
  db: Database,
  poolId: string,
  matchId: string,
  now: Date,
) => {
  const [row] = await db
    .select({
      id: matches.id,
      status: matches.status,
      homeScore: results.homeScore,
      awayScore: results.awayScore,
      home: homeTeams.shortName,
      away: awayTeams.shortName,
    })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .innerJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .innerJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .innerJoin(pools, eq(pools.seasonId, rounds.seasonId))
    .leftJoin(results, eq(results.matchId, matches.id))
    .where(
      and(
        eq(pools.id, poolId),
        eq(matches.id, matchId),
        isNotNull(rounds.lockedAt),
        lte(matches.kickoffAt, now),
      ),
    );
  return row ?? null;
};

/**
 * Saves or replaces a pool's correction of one match. Checked again here: only a match the pool
 * may correct (see `findCorrectableMatch`). Keeps what the feed said at the time, so the log
 * can show it. False when the match can't be corrected.
 */
export const saveCorrection = async (
  db: Database,
  input: SaveCorrectionInput,
): Promise<boolean> => {
  const match = await findCorrectableMatch(db, input.poolId, input.matchId, input.now);
  if (!match) return false;
  const feedScore =
    match.homeScore === null || match.awayScore === null
      ? null
      : `${String(match.homeScore)}–${String(match.awayScore)}`;
  const isScore = input.kind === 'score';
  const values = {
    kind: input.kind,
    homeScore: isScore ? input.homeScore : null,
    awayScore: isScore ? input.awayScore : null,
    reason: input.reason,
    feedScore,
    correctedBy: input.correctedBy,
    createdAt: input.now,
  };
  await db
    .insert(resultCorrections)
    .values({ poolId: input.poolId, matchId: input.matchId, ...values })
    .onConflictDoUpdate({
      target: [resultCorrections.poolId, resultCorrections.matchId],
      set: values,
    });
  return true;
};

/** "Use data feed again": takes the pool's correction off. False if there was none. */
export const removeCorrection = async (
  db: Database,
  poolId: string,
  matchId: string,
): Promise<boolean> => {
  const removed = await db
    .delete(resultCorrections)
    .where(and(eq(resultCorrections.poolId, poolId), eq(resultCorrections.matchId, matchId)))
    .returning({ matchId: resultCorrections.matchId });
  return removed.length > 0;
};
