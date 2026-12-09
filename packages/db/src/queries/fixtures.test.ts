import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { teams } from '../schema/teams.ts';
import { createTestDatabase } from '../testing/index.ts';
import { saveSeasonFixtures, type SeasonFixtures } from './fixtures.ts';

import type { DatabaseConnection } from '../database.ts';

const season = (overrides: Partial<SeasonFixtures> = {}): SeasonFixtures => ({
  competition: {
    externalId: 'PL',
    slug: 'premier-league',
    name: 'Premier League',
    roundLabel: 'Matchweek',
  },
  season: { externalId: '2500', name: '2026/27', startsOn: '2026-08-22', endsOn: '2027-05-30' },
  teams: [
    {
      externalId: '57',
      name: 'Arsenal FC',
      shortName: 'Arsenal',
      code: 'ARS',
      mainColour: '#DB0007',
      backupColour: '#FFFFFF',
    },
    {
      externalId: '61',
      name: 'Chelsea FC',
      shortName: 'Chelsea',
      code: 'CHE',
      mainColour: '#034694',
      backupColour: '#FFFFFF',
    },
  ],
  matches: [
    {
      externalId: '9001',
      round: 1,
      kickoffAt: new Date('2026-08-22T11:30:00Z'),
      status: 'scheduled',
      homeTeamExternalId: '57',
      awayTeamExternalId: '61',
    },
    {
      externalId: '9002',
      round: 2,
      kickoffAt: new Date('2026-08-29T14:00:00Z'),
      status: 'scheduled',
      homeTeamExternalId: '61',
      awayTeamExternalId: '57',
    },
  ],
  ...overrides,
});

describe('saveSeasonFixtures', () => {
  let connection: DatabaseConnection;

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  it('creates the competition, season, teams, rounds and matches', async () => {
    const result = await saveSeasonFixtures(connection.db, season());

    expect(result).toEqual({ teams: 2, rounds: 2, matchesAdded: 2, changes: [] });
    const [competition] = await connection.db.select().from(competitions);
    expect(competition).toMatchObject({ slug: 'premier-league', roundLabel: 'Matchweek' });
    expect(await connection.db.select().from(seasons)).toHaveLength(1);
    expect(await connection.db.select().from(rounds)).toHaveLength(2);
    const [match] = await connection.db
      .select()
      .from(matches)
      .where(eq(matches.externalId, '9001'));
    const [arsenal] = await connection.db.select().from(teams).where(eq(teams.code, 'ARS'));
    expect(match?.homeTeamId).toBe(arsenal?.id);
  });

  it('changes nothing when run again with the same data', async () => {
    const result = await saveSeasonFixtures(connection.db, season());

    expect(result).toEqual({ teams: 2, rounds: 2, matchesAdded: 0, changes: [] });
    expect(await connection.db.select().from(matches)).toHaveLength(2);
    expect(await connection.db.select().from(competitions)).toHaveLength(1);
  });

  it('moves a kickoff, reports it, and keeps the match row', async () => {
    const [before] = await connection.db
      .select()
      .from(matches)
      .where(eq(matches.externalId, '9002'));
    const input = season();
    const moved = new Date('2026-08-30T15:30:00Z');

    const result = await saveSeasonFixtures(connection.db, {
      ...input,
      matches: input.matches.map((m) => (m.externalId === '9002' ? { ...m, kickoffAt: moved } : m)),
    });

    expect(result.changes).toEqual([
      {
        externalId: '9002',
        round: 2,
        kickoffAt: { from: new Date('2026-08-29T14:00:00Z'), to: moved },
        status: null,
      },
    ]);
    const [after] = await connection.db
      .select()
      .from(matches)
      .where(eq(matches.externalId, '9002'));
    expect(after?.id).toBe(before?.id);
    expect(after?.kickoffAt).toEqual(moved);
  });

  it('marks a match postponed without moving it out of its round', async () => {
    const input = season();
    const result = await saveSeasonFixtures(connection.db, {
      ...input,
      matches: input.matches.map((m) =>
        m.externalId === '9001' ? { ...m, status: 'postponed' as const } : m,
      ),
    });

    expect(result.changes).toContainEqual({
      externalId: '9001',
      round: 1,
      kickoffAt: null,
      status: { from: 'scheduled', to: 'postponed' },
    });
    const [match] = await connection.db
      .select({ status: matches.status, round: rounds.number })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .where(eq(matches.externalId, '9001'));
    expect(match).toEqual({ status: 'postponed', round: 1 });
  });

  it('updates team details and kit colours from the input', async () => {
    const input = season();
    await saveSeasonFixtures(connection.db, {
      ...input,
      teams: input.teams.map((t) => (t.code === 'CHE' ? { ...t, backupColour: '#DBA111' } : t)),
    });

    const [chelsea] = await connection.db.select().from(teams).where(eq(teams.code, 'CHE'));
    expect(chelsea?.backupColour).toBe('#DBA111');
    expect(await connection.db.select().from(teams)).toHaveLength(2);
  });

  it('saves an empty season without failing', async () => {
    const result = await saveSeasonFixtures(
      connection.db,
      season({
        season: {
          externalId: '2600',
          name: '2027/28',
          startsOn: '2027-08-14',
          endsOn: '2028-05-21',
        },
        teams: [],
        matches: [],
      }),
    );

    expect(result).toEqual({ teams: 0, rounds: 0, matchesAdded: 0, changes: [] });
  });

  it('rolls everything back when a match names a team it wasn’t given', async () => {
    const input = season({
      season: { externalId: '2700', name: '2028/29', startsOn: '2028-08-12', endsOn: '2029-05-20' },
    });
    const broken = {
      ...input,
      matches: [{ ...input.matches[0], externalId: '9999', awayTeamExternalId: '404' }],
    } as SeasonFixtures;

    await expect(saveSeasonFixtures(connection.db, broken)).rejects.toThrow(
      'Fixtures refer to an unknown team: 404',
    );
    expect(
      await connection.db.select().from(seasons).where(eq(seasons.externalId, '2700')),
    ).toHaveLength(0);
  });
});
