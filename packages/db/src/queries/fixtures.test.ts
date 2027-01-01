import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches, results } from '../schema/matches.ts';
import { teams } from '../schema/teams.ts';
import { createTestDatabase } from '../testing/index.ts';
import {
  saveMatchUpdates,
  saveSeasonFixtures,
  type MatchUpdate,
  type SeasonFixtures,
} from './fixtures.ts';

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
      score: null,
    },
    {
      externalId: '9002',
      round: 2,
      kickoffAt: new Date('2026-08-29T14:00:00Z'),
      status: 'scheduled',
      homeTeamExternalId: '61',
      awayTeamExternalId: '57',
      score: null,
    },
  ],
  ...overrides,
});

describe('saveSeasonFixtures', () => {
  let connection: DatabaseConnection;
  const scoreOf = (externalId: string) => readScore(connection, externalId);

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
        score: null,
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
      score: null,
    });
    const [match] = await connection.db
      .select({ status: matches.status, round: rounds.number })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .where(eq(matches.externalId, '9001'));
    expect(match).toEqual({ status: 'postponed', round: 1 });
  });

  it('saves a score that arrives with the season and reports it once', async () => {
    const input = season();
    const finished = {
      ...input,
      matches: input.matches.map((m) =>
        m.externalId === '9002'
          ? { ...m, status: 'finished' as const, score: { home: 0, away: 3 } }
          : m,
      ),
    };

    const first = await saveSeasonFixtures(connection.db, finished);
    const again = await saveSeasonFixtures(connection.db, finished);

    expect(first.changes).toContainEqual(
      expect.objectContaining({
        externalId: '9002',
        status: { from: 'scheduled', to: 'finished' },
        score: { from: null, to: { home: 0, away: 3 } },
      }),
    );
    expect(again.changes).toEqual([]);
    expect(await scoreOf('9002')).toEqual({ homeScore: 0, awayScore: 3, outcome: 'away' });
  });

  it('keeps a finished match when the season data is older than ours', async () => {
    // 9002 is finished 0–3 from the test above; the provider sends it as not started.
    const result = await saveSeasonFixtures(connection.db, season());

    expect(result.changes).toEqual([]);
    expect(await scoreOf('9002')).toEqual({ homeScore: 0, awayScore: 3, outcome: 'away' });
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

  it('saves a score for a match it adds', async () => {
    const input = season({
      season: { externalId: '2650', name: '2025/26', startsOn: '2025-08-16', endsOn: '2026-05-24' },
    });
    const [first] = input.matches;
    if (first === undefined) throw new Error('season() has matches');

    await saveSeasonFixtures(connection.db, {
      ...input,
      matches: [{ ...first, externalId: '8001', status: 'finished', score: { home: 2, away: 2 } }],
    });

    expect(await scoreOf('8001')).toEqual({ homeScore: 2, awayScore: 2, outcome: 'draw' });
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

describe('saveMatchUpdates', () => {
  let connection: DatabaseConnection;
  const scoreOf = (externalId: string) => readScore(connection, externalId);
  const statusOf = async (externalId: string) => {
    const [match] = await connection.db
      .select({ status: matches.status })
      .from(matches)
      .where(eq(matches.externalId, externalId));
    return match?.status;
  };

  beforeAll(async () => {
    connection = await createTestDatabase();
    await saveSeasonFixtures(connection.db, season());
  });

  afterAll(async () => {
    await connection.close();
  });

  const kickoff = new Date('2026-08-22T11:30:00Z');
  const secondKickoff = new Date('2026-08-29T14:00:00Z');

  it('follows a match from kickoff to full time', async () => {
    const live = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'live', score: { home: 0, away: 0 } },
    ]);
    expect(live).toEqual({
      changes: [
        {
          externalId: '9001',
          round: 1,
          kickoffAt: null,
          status: { from: 'scheduled', to: 'live' },
          score: { from: null, to: { home: 0, away: 0 } },
        },
      ],
      unknown: [],
    });

    const goal = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'live', score: { home: 1, away: 0 } },
    ]);
    expect(goal.changes[0]).toMatchObject({
      status: null,
      score: { from: { home: 0, away: 0 }, to: { home: 1, away: 0 } },
    });

    await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'finished', score: { home: 1, away: 0 } },
    ]);
    const [match] = await connection.db
      .select({ status: matches.status })
      .from(matches)
      .where(eq(matches.externalId, '9001'));
    expect(match?.status).toBe('finished');
    expect(await scoreOf('9001')).toEqual({
      homeScore: 1,
      awayScore: 0,
      outcome: 'home',
    });
  });

  it('writes nothing when nothing changed, so it is safe to rerun', async () => {
    const update = {
      externalId: '9001',
      kickoffAt: kickoff,
      status: 'finished',
      score: { home: 1, away: 0 },
    } as const;
    const [before] = await connection.db.select().from(results);

    expect(await saveMatchUpdates(connection.db, [update])).toEqual({ changes: [], unknown: [] });
    const [after] = await connection.db.select().from(results);
    expect(after?.updatedAt).toEqual(before?.updatedAt);
  });

  it('keeps a live or finished match when the provider sends old data for it', async () => {
    // Seen on 12 Dec: "not started" with no score, an hour after a live score.
    const backToScheduled = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'scheduled', score: null },
    ]);
    const backToLive = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'live', score: { home: 0, away: 0 } },
    ]);
    const noScore = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'finished', score: null },
    ]);

    expect([backToScheduled, backToLive, noScore]).toEqual([
      { changes: [], unknown: [] },
      { changes: [], unknown: [] },
      { changes: [], unknown: [] },
    ]);
    expect(await statusOf('9001')).toBe('finished');
    expect(await scoreOf('9001')).toMatchObject({ homeScore: 1, awayScore: 0 });
  });

  it('still saves a corrected final score', async () => {
    const result = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'finished', score: { home: 2, away: 0 } },
    ]);

    expect(result.changes[0]?.score).toEqual({
      from: { home: 1, away: 0 },
      to: { home: 2, away: 0 },
    });
    expect(await scoreOf('9001')).toMatchObject({ homeScore: 2, awayScore: 0 });
  });

  it('removes the score of a match that is postponed after kickoff', async () => {
    const result = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: kickoff, status: 'postponed', score: null },
    ]);

    expect(result.changes[0]).toMatchObject({
      status: { from: 'finished', to: 'postponed' },
      score: { from: { home: 2, away: 0 }, to: null },
    });
    expect(await scoreOf('9001')).toBeUndefined();
  });

  it('lets a rescheduled match go back to not started', async () => {
    const newKickoff = new Date('2026-09-15T19:00:00Z');
    const result = await saveMatchUpdates(connection.db, [
      { externalId: '9001', kickoffAt: newKickoff, status: 'scheduled', score: null },
    ]);

    expect(result.changes[0]).toMatchObject({
      kickoffAt: { from: kickoff, to: newKickoff },
      status: { from: 'postponed', to: 'scheduled' },
    });
    expect(await statusOf('9001')).toBe('scheduled');
  });

  it('skips matches it does not have yet and reports them', async () => {
    const result = await saveMatchUpdates(connection.db, [
      { externalId: '404', kickoffAt: kickoff, status: 'live', score: { home: 1, away: 0 } },
    ]);

    expect(result).toEqual({ changes: [], unknown: ['404'] });
  });

  it('keeps the clock of a live match without reporting it as a change', async () => {
    const clockOf = async () => {
      const [row] = await connection.db
        .select({
          minute: matches.liveMinute,
          addedMinutes: matches.liveAddedMinutes,
          paused: matches.livePaused,
        })
        .from(matches)
        .where(eq(matches.externalId, '9002'));
      return row;
    };
    const live = (clock: MatchUpdate['clock']) =>
      saveMatchUpdates(connection.db, [
        {
          externalId: '9002',
          kickoffAt: secondKickoff,
          status: 'live',
          score: { home: 0, away: 0 },
          clock,
        },
      ]);

    await live({ minute: 12, addedMinutes: null, paused: false });
    expect(await clockOf()).toEqual({ minute: 12, addedMinutes: null, paused: false });

    expect(await live({ minute: 45, addedMinutes: 2, paused: false })).toEqual({
      changes: [],
      unknown: [],
    });
    expect(await clockOf()).toEqual({ minute: 45, addedMinutes: 2, paused: false });

    await live({ minute: 45, addedMinutes: null, paused: true });
    expect(await clockOf()).toEqual({ minute: 45, addedMinutes: null, paused: true });

    // A sync that doesn't track the clock leaves it alone.
    await live(undefined);
    expect(await clockOf()).toEqual({ minute: 45, addedMinutes: null, paused: true });

    // Null means the provider doesn't know the minute any more.
    await live(null);
    expect(await clockOf()).toEqual({ minute: null, addedMinutes: null, paused: false });

    await live({ minute: 90, addedMinutes: 4, paused: false });
    await saveMatchUpdates(connection.db, [
      {
        externalId: '9002',
        kickoffAt: secondKickoff,
        status: 'finished',
        score: { home: 0, away: 0 },
        clock: { minute: 90, addedMinutes: 4, paused: false },
      },
    ]);
    expect(await clockOf()).toEqual({ minute: null, addedMinutes: null, paused: false });
  });

  describe('with two feeds that disagree (#743)', () => {
    const update = (overrides: Partial<MatchUpdate>): MatchUpdate => ({
      externalId: '9002',
      kickoffAt: secondKickoff,
      status: 'live',
      score: { home: 3, away: 1 },
      ...overrides,
    });
    const save = (overrides: Partial<MatchUpdate>) =>
      saveMatchUpdates(connection.db, [update(overrides)]);
    const saved = async () => {
      const [match] = await connection.db
        .select({
          id: matches.id,
          status: matches.status,
          ended: matches.ended,
          home: results.homeScore,
          away: results.awayScore,
        })
        .from(matches)
        .leftJoin(results, eq(results.matchId, matches.id))
        .where(eq(matches.externalId, '9002'));
      return match;
    };

    beforeEach(async () => {
      await connection.db
        .update(matches)
        .set({ status: 'scheduled', ended: false, kickoffAt: secondKickoff })
        .where(eq(matches.externalId, '9002'));
      const match = await saved();
      await connection.db.delete(results).where(eq(results.matchId, match?.id ?? ''));
      await save({});
    });

    it('marks a live match as over without finishing it, and reports it once', async () => {
      const { changes } = await save({ ended: true });

      expect(changes).toMatchObject([{ externalId: '9002', status: null, ended: true }]);
      expect(await saved()).toMatchObject({ status: 'live', ended: true, home: 3, away: 1 });
      expect((await save({ ended: true })).changes).toEqual([]);
    });

    it('keeps full time and its score while the provider is behind', async () => {
      await save({ ended: true });
      await save({ score: { home: 3, away: 0 } });
      await save({ status: 'scheduled', score: null });

      expect(await saved()).toMatchObject({ status: 'live', ended: true, home: 3, away: 1 });
    });

    it('takes full time back when the source says the match is on again', async () => {
      await save({ ended: true });
      const { changes } = await save({ ended: false });

      expect(changes).toMatchObject([{ ended: false }]);
      expect(await saved()).toMatchObject({ status: 'live', ended: false });
    });

    it('finishes with the provider’s final score, whatever the source said', async () => {
      await save({ ended: true });
      const { changes } = await save({ status: 'finished', score: { home: 3, away: 2 } });

      expect(changes).toMatchObject([{ status: { from: 'live', to: 'finished' } }]);
      expect(await saved()).toMatchObject({ status: 'finished', ended: false, home: 3, away: 2 });
    });

    it('finishes it in the season sync too', async () => {
      await save({ ended: true });
      const input = season();
      await saveSeasonFixtures(connection.db, {
        ...input,
        matches: input.matches.map((match) =>
          match.externalId === '9002'
            ? { ...match, status: 'finished', score: { home: 3, away: 1 } }
            : match,
        ),
      });

      expect(await saved()).toMatchObject({ status: 'finished', ended: false });
    });

    it('doesn’t go back to an older score just after a goal', async () => {
      await save({ score: { home: 2, away: 1 }, behind: true });
      expect(await saved()).toMatchObject({ home: 3, away: 1 });

      // The source itself can take a goal back.
      await save({ score: { home: 2, away: 1 } });
      expect(await saved()).toMatchObject({ home: 2, away: 1 });
    });

    it('takes the lower score once the provider has had time to catch up', async () => {
      const match = await saved();
      await connection.db
        .update(results)
        .set({ updatedAt: new Date(Date.now() - 11 * 60_000) })
        .where(eq(results.matchId, match?.id ?? ''));
      await save({ score: { home: 2, away: 1 }, behind: true });

      expect(await saved()).toMatchObject({ home: 2, away: 1 });
    });

    it('takes a higher score from a provider that may be behind', async () => {
      await save({ score: { home: 3, away: 2 }, behind: true });

      expect(await saved()).toMatchObject({ home: 3, away: 2 });
    });
  });

  it('does nothing with no updates', async () => {
    expect(await saveMatchUpdates(connection.db, [])).toEqual({ changes: [], unknown: [] });
  });
});

const readScore = async (connection: DatabaseConnection, externalId: string) => {
  const [score] = await connection.db
    .select({
      homeScore: results.homeScore,
      awayScore: results.awayScore,
      outcome: results.outcome,
    })
    .from(results)
    .innerJoin(matches, eq(matches.id, results.matchId))
    .where(eq(matches.externalId, externalId));
  return score;
};
