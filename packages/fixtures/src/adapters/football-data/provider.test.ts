import { describe, expect, it } from 'vitest';

import { createFootballDataClient } from './client.ts';
import { createFootballDataProvider } from './provider.ts';
import { recording, replayFetch } from './testing.ts';

const provider = (bodies?: Parameters<typeof replayFetch>[0]) =>
  createFootballDataProvider(
    createFootballDataClient({
      apiKey: 'k',
      fetch: replayFetch(bodies),
      sleep: () => Promise.resolve(),
    }),
  );

describe('createFootballDataProvider', () => {
  it('turns the recorded season into our terms', async () => {
    const season = await provider().currentSeason('PL');

    expect(season).toMatchObject({
      externalId: '2600',
      startsOn: '2026-08-22',
      endsOn: '2027-05-30',
    });
    expect(season.teams).toHaveLength(6);
    expect(season.teams[0]).toEqual({
      externalId: '57',
      name: 'Arsenal FC',
      shortName: 'Arsenal',
      code: 'ARS',
    });
    expect(season.matches[0]).toEqual({
      externalId: '600101',
      round: 1,
      stage: 'REGULAR_SEASON',
      kickoffAt: new Date('2026-08-22T11:30:00Z'),
      status: 'finished',
      homeTeamExternalId: '57',
      awayTeamExternalId: '61',
      homeTeamCode: 'ARS',
      awayTeamCode: 'CHE',
      score: { home: 2, away: 1 },
    });
    expect(season.matches[3]?.score).toBeNull();
  });

  it('maps every provider status to ours', async () => {
    const statuses = {
      SCHEDULED: 'scheduled',
      TIMED: 'scheduled',
      IN_PLAY: 'live',
      PAUSED: 'live',
      FINISHED: 'finished',
      AWARDED: 'finished',
      SUSPENDED: 'postponed',
      POSTPONED: 'postponed',
      CANCELLED: 'cancelled',
    } as const;
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const matches = Object.keys(statuses).map((status, i) => ({ ...template, id: i, status }));

    const season = await provider({ matches: { matches } }).currentSeason('PL');

    expect(season.matches.map((m) => m.status)).toEqual(Object.values(statuses));
  });

  it('asks for the matches between two dates in one request', async () => {
    const requested: URL[] = [];
    const replay = replayFetch();
    const client = createFootballDataClient({
      apiKey: 'k',
      fetch: (input, init) => {
        requested.push(new URL(input instanceof Request ? input.url : input));
        return replay(input, init);
      },
      sleep: () => Promise.resolve(),
    });

    const matches = await createFootballDataProvider(client).matchesBetween(
      'PL',
      '2026-12-12',
      '2026-12-13',
    );

    expect(requested.map((url) => `${url.pathname}${url.search}`)).toEqual([
      '/v4/competitions/PL/matches?dateFrom=2026-12-12&dateTo=2026-12-13',
    ]);
    expect(matches).toHaveLength(6);
  });

  it('reads a live score with only one side known as no score', async () => {
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const matches = {
      matches: [{ ...template, status: 'IN_PLAY', score: { fullTime: { home: 0, away: null } } }],
    };

    const [match] = await provider({ matches }).matchesBetween('PL', '2026-12-12', '2026-12-12');

    expect(match).toMatchObject({ status: 'live', score: null });
  });

  it('reads a knockout match with no matchday, and scores it on the 90-minute result', async () => {
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const matches = {
      matches: [
        {
          ...template,
          matchday: null,
          stage: 'LAST_16',
          score: {
            duration: 'EXTRA_TIME',
            fullTime: { home: 2, away: 1 },
            regularTime: { home: 1, away: 1 },
          },
        },
      ],
    };

    const [match] = await provider({ matches }).matchesBetween('CL', '2027-03-10', '2027-03-10');

    expect(match).toMatchObject({ round: null, stage: 'LAST_16', score: { home: 1, away: 1 } });
  });

  it('leaves out a knockout match whose teams the draw hasn’t named yet', async () => {
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const unknownTeam = { id: null, name: null, shortName: null, tla: null, crest: null };
    const matches = {
      matches: [
        template,
        { ...template, id: 7001, stage: 'FINAL', homeTeam: unknownTeam, awayTeam: unknownTeam },
      ],
    };

    const season = await provider({ matches }).currentSeason('CL');

    expect(season.matches.map((m) => m.externalId)).toEqual(['600101']);
  });

  it('fails loudly on a status it has never seen', async () => {
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const matches = { matches: [{ ...template, status: 'ABANDONED' }] };

    await expect(provider({ matches }).currentSeason('PL')).rejects.toThrow(
      /\/competitions\/PL\/matches: unexpected response/,
    );
  });

  it('refuses a season that changed between requests', async () => {
    const teams = { ...recording('teams'), season: { id: 2700 } };

    await expect(provider({ teams }).currentSeason('PL')).rejects.toThrow(
      'season changed while syncing',
    );
  });
});
