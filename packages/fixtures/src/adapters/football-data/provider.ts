import { z } from 'zod';

import { FootballDataError, type FootballDataClient } from './client.ts';
import {
  competitionSchema,
  matchesSchema,
  teamsSchema,
  type FootballDataMatchStatus,
} from './schemas.ts';

import type {
  FixturesProvider,
  MatchClock,
  ProviderMatch,
  ProviderSeason,
} from '../../provider.ts';
import type { MatchStatus } from '@kickoff/core';

type FootballDataMatch = z.infer<typeof matchesSchema>['matches'][number];

const STATUS: Readonly<Record<FootballDataMatchStatus, MatchStatus>> = {
  // TIMED means the kickoff time is confirmed; SCHEDULED means it may still move.
  SCHEDULED: 'scheduled',
  TIMED: 'scheduled',
  IN_PLAY: 'live',
  PAUSED: 'live',
  FINISHED: 'finished',
  // A result decided off the pitch still settles the match.
  AWARDED: 'finished',
  // Suspended (abandoned) matches are replayed or resumed later, like postponed ones.
  SUSPENDED: 'postponed',
  POSTPONED: 'postponed',
  CANCELLED: 'cancelled',
};

/**
 * Fixtures from football-data.org v4: three requests per season (competition, teams, matches),
 * one per poll of the matches on today.
 */
export const createFootballDataProvider = (client: FootballDataClient): FixturesProvider => ({
  async currentSeason(competitionCode) {
    const base = `/competitions/${encodeURIComponent(competitionCode)}`;
    const competition = parse(competitionSchema, await client.get(base), base);
    const seasonId = competition.currentSeason.id;
    const teams = parse(teamsSchema, await client.get(`${base}/teams`), `${base}/teams`);
    const { matches } = parse(
      matchesSchema,
      await client.get(`${base}/matches`),
      `${base}/matches`,
    );

    if (teams.season.id !== seasonId || matches.some((m) => m.season.id !== seasonId)) {
      // The API rolled over to a new season between our requests. The next run will be consistent.
      throw new FootballDataError(`${base}: season changed while syncing, try again`);
    }

    const season: ProviderSeason = {
      externalId: String(seasonId),
      startsOn: competition.currentSeason.startDate,
      endsOn: competition.currentSeason.endDate,
      teams: teams.teams.map((team) => ({
        externalId: String(team.id),
        name: team.name,
        shortName: team.shortName,
        code: team.tla,
      })),
      matches: matches.map(toProviderMatch),
    };
    return season;
  },

  async matchesBetween(competitionCode, from, to) {
    const path = `/competitions/${encodeURIComponent(competitionCode)}/matches`;
    const body = await client.get(path, { dateFrom: from, dateTo: to });
    return parse(matchesSchema, body, path).matches.map(toProviderMatch);
  },
});

const toProviderMatch = (match: FootballDataMatch): ProviderMatch => {
  const { home, away } = match.score.fullTime;
  return {
    externalId: String(match.id),
    round: match.matchday,
    kickoffAt: new Date(match.utcDate),
    status: STATUS[match.status],
    homeTeamExternalId: String(match.homeTeam.id),
    awayTeamExternalId: String(match.awayTeam.id),
    homeTeamCode: match.homeTeam.tla,
    awayTeamCode: match.awayTeam.tla,
    ...(match.homeTeam.name !== undefined && { homeTeamName: match.homeTeam.name }),
    ...(match.awayTeam.name !== undefined && { awayTeamName: match.awayTeam.name }),
    score: home === null || away === null ? null : { home, away },
    clock: STATUS[match.status] === 'live' ? toClock(match) : null,
  };
};

const toClock = ({ status, minute, injuryTime }: FootballDataMatch): MatchClock => ({
  minute,
  // Added time only means something next to a minute.
  addedMinutes: minute === null || injuryTime === 0 ? null : injuryTime,
  paused: status === 'PAUSED',
});

function parse<T>(schema: z.ZodType<T>, body: unknown, path: string): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new FootballDataError(`${path}: unexpected response\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
