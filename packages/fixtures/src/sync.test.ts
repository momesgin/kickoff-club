import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createFootballDataClient } from './adapters/football-data/client.ts';
import { createFootballDataProvider } from './adapters/football-data/provider.ts';
import { recording, replayFetch } from './adapters/football-data/testing.ts';
import { COMPETITIONS } from './competitions.ts';
import { formatSyncSummary, seasonName, syncCompetition } from './sync.ts';

import type { DatabaseConnection } from '@kickoff/db';

const premierLeague = COMPETITIONS['PL'];
if (premierLeague === undefined) throw new Error('PL is configured');

const provider = (bodies?: Parameters<typeof replayFetch>[0]) =>
  createFootballDataProvider(
    createFootballDataClient({
      apiKey: 'k',
      fetch: replayFetch(bodies),
      sleep: () => Promise.resolve(),
    }),
  );

describe('syncCompetition', () => {
  let connection: DatabaseConnection;

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  it('loads the recorded season with our names and kit colours', async () => {
    const result = await syncCompetition(provider(), connection.db, premierLeague);

    expect(result).toMatchObject({
      competition: 'Premier League',
      season: '2026/27',
      teams: 6,
      rounds: 3,
      matchesAdded: 6,
      changes: [],
      teamsWithoutDetails: [],
    });
    const teams = await connection.db.query.teams.findMany({
      orderBy: (t, { asc }) => asc(t.code),
    });
    expect(teams.find((t) => t.code === 'MUN')).toMatchObject({
      name: 'Manchester United',
      shortName: 'Man Utd',
      mainColour: '#DA291C',
    });
  });

  it('reports a moved kickoff on the next run, labelled by team codes', async () => {
    const recorded = recording('matches');
    const matches = (recorded['matches'] as Record<string, unknown>[]).map((m) =>
      m['id'] === 601502 ? { ...m, utcDate: '2026-12-13T16:30:00Z' } : m,
    );

    const result = await syncCompetition(
      provider({ matches: { ...recorded, matches } }),
      connection.db,
      premierLeague,
    );

    expect(result.matchesAdded).toBe(0);
    expect(result.changes).toEqual([
      {
        externalId: '601502',
        label: 'MUN v ARS',
        round: 15,
        kickoffAt: {
          from: new Date('2026-12-12T17:30:00Z'),
          to: new Date('2026-12-13T16:30:00Z'),
        },
        status: null,
      },
    ]);
  });

  it('keeps syncing a team we have no details for, in neutral colours', async () => {
    const recorded = recording('teams');
    const teams = (recorded['teams'] as Record<string, unknown>[]).map((t) =>
      t['tla'] === 'HUL' ? { ...t, tla: 'XYZ', shortName: 'Newcomers' } : t,
    );

    const result = await syncCompetition(
      provider({ teams: { ...recorded, teams } }),
      connection.db,
      premierLeague,
    );

    expect(result.teamsWithoutDetails).toEqual(['XYZ']);
    const team = await connection.db.query.teams.findFirst({
      where: (t, { eq }) => eq(t.code, 'XYZ'),
    });
    expect(team).toMatchObject({ shortName: 'Newcomers', mainColour: '#6B6B76' });
  });
});

describe('seasonName', () => {
  it('spans two years for a league season', () => {
    expect(seasonName({ startsOn: '2026-08-22', endsOn: '2027-05-30' })).toBe('2026/27');
  });

  it('is one year for a season inside a calendar year', () => {
    expect(seasonName({ startsOn: '2026-06-11', endsOn: '2026-07-19' })).toBe('2026');
  });
});

describe('formatSyncSummary', () => {
  const base = {
    competition: 'Premier League',
    season: '2026/27',
    teams: 20,
    rounds: 38,
    matchesAdded: 0,
    changes: [],
    teamsWithoutDetails: [],
  };

  it('says nothing changed in one line', () => {
    expect(formatSyncSummary(base)).toBe(
      '### Premier League 2026/27\n\n20 teams, 38 rounds, 0 new matches, 0 changed.\n',
    );
  });

  it('lists changes and teams that need details', () => {
    const summary = formatSyncSummary({
      ...base,
      changes: [
        {
          externalId: '1',
          label: 'MUN v ARS',
          round: 15,
          kickoffAt: {
            from: new Date('2026-12-12T17:30:00Z'),
            to: new Date('2026-12-13T16:30:00Z'),
          },
          status: null,
        },
        {
          externalId: '2',
          label: 'HUL v MUN',
          round: 2,
          kickoffAt: null,
          status: { from: 'scheduled', to: 'postponed' },
        },
      ],
      teamsWithoutDetails: ['XYZ'],
    });

    expect(summary).toContain(
      '| MUN v ARS | 15 | 2026-12-12 17:30 → 2026-12-13 16:30 | unchanged |',
    );
    expect(summary).toContain('| HUL v MUN | 2 | unchanged | scheduled → postponed |');
    expect(summary).toContain('`packages/fixtures/src/teams`): XYZ.');
  });
});
