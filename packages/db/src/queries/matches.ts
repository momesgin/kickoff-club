import { and, asc, eq, gte, inArray, lte, notInArray, or, ne } from 'drizzle-orm';
import { alias, type AnyPgColumn } from 'drizzle-orm/pg-core';

import { matches, results } from '../schema/matches.ts';
import { teams } from '../schema/teams.ts';

import type { Database } from '../database.ts';

const homeTeams = alias(teams, 'home_team');
const awayTeams = alias(teams, 'away_team');

type TeamColumnKey = 'id' | 'name' | 'shortName' | 'code' | 'mainColour' | 'backupColour';

const teamColumns = <T extends Record<TeamColumnKey, AnyPgColumn>>(
  table: T,
): Pick<T, TeamColumnKey> => ({
  id: table.id,
  name: table.name,
  shortName: table.shortName,
  code: table.code,
  mainColour: table.mainColour,
  backupColour: table.backupColour,
});

/** The matches of a round in kickoff order, with both teams and the result once there is one. */
// Drizzle turns the nested `result` into null when the left join finds no row.
export const listRoundMatches = (db: Database, roundId: string) =>
  db
    .select({
      id: matches.id,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
      home: teamColumns(homeTeams),
      away: teamColumns(awayTeams),
      result: {
        homeScore: results.homeScore,
        awayScore: results.awayScore,
        outcome: results.outcome,
      },
      clock: {
        minute: matches.liveMinute,
        addedMinutes: matches.liveAddedMinutes,
        paused: matches.livePaused,
      },
    })
    .from(matches)
    .innerJoin(homeTeams, eq(matches.homeTeamId, homeTeams.id))
    .innerJoin(awayTeams, eq(matches.awayTeamId, awayTeams.id))
    .leftJoin(results, eq(results.matchId, matches.id))
    .where(eq(matches.roundId, roundId))
    .orderBy(asc(matches.kickoffAt), asc(homeTeams.name));

export type RoundMatch = Awaited<ReturnType<typeof listRoundMatches>>[number];

export interface LiveWindow {
  /** How long after kickoff a match counts as on whatever its status. */
  readonly settleHours: number;
  /** How long a match that never reported full time still counts as on. */
  readonly stuckHours: number;
}

const HOUR = 3_600_000;

/**
 * Whether any match is on right now, by our own data: kicked off less than `settleHours` ago, or
 * less than `stuckHours` ago and not finished. Postponed and cancelled matches are never on. The
 * same rule as the fixtures package's `matchesOn`, which decides from the provider's data.
 */
export const hasMatchOn = async (
  db: Database,
  now: Date,
  { settleHours, stuckHours }: LiveWindow,
): Promise<boolean> => {
  const settled = new Date(now.getTime() - settleHours * HOUR);
  const stuck = new Date(now.getTime() - stuckHours * HOUR);
  const [row] = await db
    .select({ id: matches.id })
    .from(matches)
    .where(
      and(
        lte(matches.kickoffAt, now),
        gte(matches.kickoffAt, stuck),
        notInArray(matches.status, ['postponed', 'cancelled']),
        or(gte(matches.kickoffAt, settled), ne(matches.status, 'finished')),
      ),
    )
    .limit(1);
  return row !== undefined;
};

/** After kickoff, the soonest a match can be over: two halves and the break. */
const SHORTEST_MATCH_MINUTES = 105;

/**
 * Whether a match that should be over by now isn't finished in our data. That happens when nobody
 * had the app open at full time, so nothing saved it. One kicked off over `stuckHours` ago is left
 * out: no update asks about it any more.
 */
export const hasOverdueMatch = async (
  db: Database,
  now: Date,
  { stuckHours }: Pick<LiveWindow, 'stuckHours'>,
): Promise<boolean> => {
  const [row] = await db
    .select({ id: matches.id })
    .from(matches)
    .where(
      and(
        lte(matches.kickoffAt, new Date(now.getTime() - SHORTEST_MATCH_MINUTES * 60_000)),
        gte(matches.kickoffAt, new Date(now.getTime() - stuckHours * HOUR)),
        inArray(matches.status, ['scheduled', 'live']),
      ),
    )
    .limit(1);
  return row !== undefined;
};
