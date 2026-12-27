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
      kickoffAt: new Date('2026-08-22T11:30:00Z'),
      status: 'finished',
      homeTeamExternalId: '57',
      awayTeamExternalId: '61',
      homeTeamCode: 'ARS',
      awayTeamCode: 'CHE',
      homeTeamName: 'Arsenal FC',
      awayTeamName: 'Chelsea FC',
      score: { home: 2, away: 1 },
      clock: null,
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

  it('reads the clock of a live match', async () => {
    const [template] = recording('matches')['matches'] as Record<string, unknown>[];
    const live = (fields: Record<string, unknown>) => ({
      ...template,
      status: 'IN_PLAY',
      ...fields,
    });
    const matches = {
      matches: [
        live({ id: 1, minute: 67, injuryTime: null }),
        live({ id: 2, minute: 45, injuryTime: 3 }),
        live({ id: 3, status: 'PAUSED', minute: 45, injuryTime: 0 }),
        live({ id: 4, minute: '23' }),
        live({ id: 5 }),
        live({ id: 6, minute: 'HT', injuryTime: { added: 2 } }),
        { ...template, id: 7, status: 'FINISHED', minute: 90, injuryTime: 5 },
      ],
    };

    const found = await provider({ matches }).matchesBetween('PL', '2026-12-12', '2026-12-12');

    expect(found.map((m) => m.clock)).toEqual([
      { minute: 67, addedMinutes: null, paused: false },
      { minute: 45, addedMinutes: 3, paused: false },
      { minute: 45, addedMinutes: null, paused: true },
      { minute: 23, addedMinutes: null, paused: false },
      { minute: null, addedMinutes: null, paused: false },
      { minute: null, addedMinutes: null, paused: false },
      null,
    ]);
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
