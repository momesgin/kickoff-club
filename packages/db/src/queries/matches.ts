import { asc, eq } from 'drizzle-orm';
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
    })
    .from(matches)
    .innerJoin(homeTeams, eq(matches.homeTeamId, homeTeams.id))
    .innerJoin(awayTeams, eq(matches.awayTeamId, awayTeams.id))
    .leftJoin(results, eq(results.matchId, matches.id))
    .where(eq(matches.roundId, roundId))
    .orderBy(asc(matches.kickoffAt), asc(homeTeams.name));

export type RoundMatch = Awaited<ReturnType<typeof listRoundMatches>>[number];
