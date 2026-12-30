import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { results } from '../schema/matches.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { hasMatchOn, hasOverdueMatch, listRoundMatches } from './matches.ts';

import type { DatabaseConnection } from '../database.ts';

describe('listRoundMatches', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('returns the round’s matches in kickoff order with both teams', async () => {
    const round = await make.round();
    const arsenal = await make.team({ name: 'Arsenal', shortName: 'Arsenal', code: 'ARS' });
    const chelsea = await make.team({ name: 'Chelsea', shortName: 'Chelsea', code: 'CHE' });
    const late = await make.match({
      roundId: round.id,
      kickoffAt: new Date('2026-12-13T17:30:00Z'),
    });
    const early = await make.match({
      roundId: round.id,
      kickoffAt: new Date('2026-12-13T12:30:00Z'),
      homeTeamId: arsenal.id,
      awayTeamId: chelsea.id,
    });

    const list = await listRoundMatches(connection.db, round.id);

    expect(list.map((m) => m.id)).toEqual([early.id, late.id]);
    expect(list[0]?.home).toMatchObject({ name: 'Arsenal', code: 'ARS' });
    expect(list[0]?.away).toMatchObject({ name: 'Chelsea', code: 'CHE' });
  });

  it('gives null for a match without a result and the outcome for one with', async () => {
    const round = await make.round();
    const kickoffAt = new Date('2026-12-06T15:00:00Z');
    const played = await make.match({ roundId: round.id, kickoffAt, status: 'finished' });
    await make.match({ roundId: round.id, kickoffAt });
    await connection.db.insert(results).values({ matchId: played.id, homeScore: 1, awayScore: 1 });

    const list = await listRoundMatches(connection.db, round.id);
    const byId = new Map(list.map((m) => [m.id, m.result]));

    expect(byId.get(played.id)).toEqual({ homeScore: 1, awayScore: 1, outcome: 'draw' });
    expect([...byId.values()].filter((r) => r === null)).toHaveLength(1);
  });

  it('leaves out matches from other rounds', async () => {
    const round = await make.round();
    const other = await make.round();
    await make.match({ roundId: other.id, kickoffAt: new Date() });

    await expect(listRoundMatches(connection.db, round.id)).resolves.toEqual([]);
  });
});

describe('hasMatchOn', () => {
  const window = { settleHours: 3, stuckHours: 12 };
  const now = new Date('2026-12-12T16:00:00Z');
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  // Each test gets its own database, because the query looks at every match.
  beforeEach(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterEach(async () => {
    await connection.close();
  });

  it('is false with no matches', async () => {
    expect(await hasMatchOn(connection.db, now, window)).toBe(false);
  });

  it('is true for a match that kicked off within the settle time, even if finished', async () => {
    const round = await make.round();
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(2), status: 'finished' });
    expect(await hasMatchOn(connection.db, now, window)).toBe(true);
  });

  it('is true for a match still not finished after the settle time', async () => {
    const round = await make.round();
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(5), status: 'live' });
    expect(await hasMatchOn(connection.db, now, window)).toBe(true);
  });

  it('is false for a finished match past the settle time', async () => {
    const round = await make.round();
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(5), status: 'finished' });
    expect(await hasMatchOn(connection.db, now, window)).toBe(false);
  });

  it('is false for matches not yet started, too old, postponed or cancelled', async () => {
    const round = await make.round();
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(-1) });
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(13), status: 'live' });
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(1), status: 'postponed' });
    await make.match({ roundId: round.id, kickoffAt: hoursAgo(1), status: 'cancelled' });
    expect(await hasMatchOn(connection.db, now, window)).toBe(false);
  });
});

describe('hasOverdueMatch', () => {
  const now = new Date('2026-12-30T23:30:00Z');
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeEach(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterEach(async () => {
    await connection.close();
  });

  it.each([
    { minutesAgo: 195, status: 'live', overdue: true },
    { minutesAgo: 195, status: 'scheduled', overdue: true },
    { minutesAgo: 195, status: 'finished', overdue: false },
    { minutesAgo: 195, status: 'postponed', overdue: false },
    { minutesAgo: 104, status: 'live', overdue: false },
    { minutesAgo: 13 * 60, status: 'live', overdue: false },
  ] as const)(
    'is $overdue for a $status match $minutesAgo minutes after kickoff',
    async ({ minutesAgo, status, overdue }) => {
      const round = await make.round();
      const kickoffAt = new Date(now.getTime() - minutesAgo * 60_000);
      await make.match({ roundId: round.id, kickoffAt, status });

      expect(await hasOverdueMatch(connection.db, now, { stuckHours: 12 })).toBe(overdue);
    },
  );
});
