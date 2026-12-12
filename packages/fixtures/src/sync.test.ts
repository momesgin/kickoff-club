import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createFootballDataClient } from './adapters/football-data/client.ts';
import { createFootballDataProvider } from './adapters/football-data/provider.ts';
import { recording, replayFetch } from './adapters/football-data/testing.ts';
import { COMPETITIONS } from './competitions.ts';
import {
  formatLiveSummary,
  formatSyncSummary,
  seasonName,
  syncCompetition,
  syncLiveScores,
} from './sync.ts';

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
        score: null,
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
    unknownStages: [],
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
          score: null,
        },
        {
          externalId: '2',
          label: 'HUL v MUN',
          round: 2,
          kickoffAt: null,
          status: { from: 'scheduled', to: 'postponed' },
          score: null,
        },
        {
          externalId: '3',
          label: 'ARS v CHE',
          round: 15,
          kickoffAt: null,
          status: { from: 'live', to: 'finished' },
          score: { from: { home: 1, away: 0 }, to: { home: 2, away: 0 } },
        },
      ],
      teamsWithoutDetails: ['XYZ'],
    });

    expect(summary).toContain(
      '| MUN v ARS | 15 | 2026-12-12 17:30 → 2026-12-13 16:30 | unchanged | unchanged |',
    );
    expect(summary).toContain('| HUL v MUN | 2 | unchanged | scheduled → postponed | unchanged |');
    expect(summary).toContain('| ARS v CHE | 15 | unchanged | live → finished | 1–0 → 2–0 |');
    expect(summary).toContain('`packages/fixtures/src/teams`): XYZ.');
  });

  it('lists stages whose matches it skipped', () => {
    expect(formatSyncSummary({ ...base, unknownStages: ['THIRD_PLACE'] })).toContain(
      '`packages/fixtures/src/competitions.ts`): THIRD_PLACE.',
    );
  });
});

describe('syncLiveScores', () => {
  let connection: DatabaseConnection;
  const requests: URL[] = [];

  /** Replays recordings, with the given changes to matches, and notes every request. */
  const liveProvider = (changes: Readonly<Record<number, Record<string, unknown>>> = {}) => {
    const recorded = recording('matches');
    const matches = (recorded['matches'] as Record<string, unknown>[]).map((m) => ({
      ...m,
      ...changes[m['id'] as number],
    }));
    const replay = replayFetch({ matches: { ...recorded, matches } });
    return createFootballDataProvider(
      createFootballDataClient({
        apiKey: 'k',
        fetch: (input, init) => {
          requests.push(new URL(input instanceof Request ? input.url : input));
          return replay(input, init);
        },
        sleep: () => Promise.resolve(),
      }),
    );
  };

  beforeAll(async () => {
    connection = await createTestDatabase();
    await syncCompetition(provider(), connection.db, premierLeague);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('leaves the database alone when no match is on', async () => {
    requests.length = 0;
    // Any use of this database throws, so the test fails if the sync touches it.
    const asleep = new Proxy(connection.db, {
      get: () => {
        throw new Error('The database was touched');
      },
    });

    const result = await syncLiveScores(
      liveProvider(),
      asleep,
      premierLeague,
      new Date('2026-12-11T12:00:00Z'),
    );

    expect(result).toEqual({
      competition: 'Premier League',
      matchesOn: 0,
      changes: [],
      unknown: [],
    });
    expect(requests).toHaveLength(1);
    expect(formatLiveSummary(result)).toBe('### Premier League\n\nNo matches on.\n');
  });

  it('asks for the last 12 hours of matches in one request and saves the live score', async () => {
    requests.length = 0;
    const result = await syncLiveScores(
      liveProvider({
        601501: { status: 'IN_PLAY', score: { fullTime: { home: 1, away: 0 } } },
      }),
      connection.db,
      premierLeague,
      new Date('2026-12-12T13:00:00Z'),
    );

    expect(requests).toHaveLength(1);
    expect(requests[0]?.pathname).toBe('/v4/competitions/PL/matches');
    expect(Object.fromEntries(requests[0]?.searchParams ?? [])).toEqual({
      dateFrom: '2026-12-12',
      dateTo: '2026-12-12',
    });
    expect(result.matchesOn).toBe(1);
    expect(result.changes).toEqual([
      {
        externalId: '601501',
        label: 'CHE v LIV',
        round: 15,
        kickoffAt: null,
        status: { from: 'scheduled', to: 'live' },
        score: { from: null, to: { home: 1, away: 0 } },
      },
    ]);
    expect(formatLiveSummary(result)).toContain('1 on, 1 changed.');
  });

  it('saves the final score and changes nothing when run again', async () => {
    const finished = {
      601501: { status: 'FINISHED', score: { fullTime: { home: 2, away: 1 } } },
    };
    const now = new Date('2026-12-12T14:30:00Z');

    const first = await syncLiveScores(liveProvider(finished), connection.db, premierLeague, now);
    const again = await syncLiveScores(liveProvider(finished), connection.db, premierLeague, now);

    expect(first.changes[0]).toMatchObject({
      status: { from: 'live', to: 'finished' },
      score: { from: { home: 1, away: 0 }, to: { home: 2, away: 1 } },
    });
    expect(again.changes).toEqual([]);
    const result = await connection.db.query.results.findFirst();
    expect(result).toMatchObject({ homeScore: 2, awayScore: 1, outcome: 'home' });
  });

  it('reports matches the provider has and we lack, without failing', async () => {
    const recorded = recording('matches');
    const [template] = recorded['matches'] as Record<string, unknown>[];
    const extra = { ...template, id: 699999, utcDate: '2026-12-12T12:30:00Z', status: 'IN_PLAY' };
    const replay = replayFetch({ matches: { matches: [extra] } });
    const withExtra = createFootballDataProvider(
      createFootballDataClient({ apiKey: 'k', fetch: replay, sleep: () => Promise.resolve() }),
    );

    const result = await syncLiveScores(
      withExtra,
      connection.db,
      premierLeague,
      new Date('2026-12-12T14:30:00Z'),
    );

    expect(result.unknown).toEqual(['699999']);
    expect(formatLiveSummary(result)).toContain('Not in our fixtures yet, skipped: 699999.');
  });
});
