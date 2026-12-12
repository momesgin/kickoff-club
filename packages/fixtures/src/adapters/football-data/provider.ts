import { z } from 'zod';

import { FootballDataError, type FootballDataClient } from './client.ts';
import {
  competitionSchema,
  matchesSchema,
  teamsSchema,
  type FootballDataMatchStatus,
} from './schemas.ts';

import type { FixturesProvider, ProviderMatch, ProviderSeason } from '../../provider.ts';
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
      matches: providerMatches(matches),
    };
    return season;
  },

  async matchesBetween(competitionCode, from, to) {
    const path = `/competitions/${encodeURIComponent(competitionCode)}/matches`;
    const body = await client.get(path, { dateFrom: from, dateTo: to });
    return providerMatches(parse(matchesSchema, body, path).matches);
  },
});

/** Our matches, leaving out knockout matches the draw hasn't given teams yet. */
const providerMatches = (matches: readonly FootballDataMatch[]): ProviderMatch[] =>
  matches.flatMap((match) => {
    const home = match.homeTeam;
    const away = match.awayTeam;
    if (home.id === null || away.id === null || home.tla === null || away.tla === null) return [];
    // Picks are about the result after 90 minutes, so extra-time goals don't count.
    const { home: homeScore, away: awayScore } = match.score.regularTime ?? match.score.fullTime;
    return [
      {
        externalId: String(match.id),
        round: match.matchday ?? null,
        stage: match.stage,
        kickoffAt: new Date(match.utcDate),
        status: STATUS[match.status],
        homeTeamExternalId: String(home.id),
        awayTeamExternalId: String(away.id),
        homeTeamCode: home.tla,
        awayTeamCode: away.tla,
        score:
          homeScore === null || awayScore === null ? null : { home: homeScore, away: awayScore },
      },
    ];
  });

function parse<T>(schema: z.ZodType<T>, body: unknown, path: string): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new FootballDataError(`${path}: unexpected response\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
