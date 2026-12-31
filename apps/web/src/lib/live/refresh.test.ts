// @vitest-environment node
import { listRoundMatches, schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshForPage, refreshLiveScores } from './refresh.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { FixturesProvider } from '@kickoff/fixtures';

const now = new Date('2026-12-12T16:00:00Z');
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

const fakeProvider = () => {
  const matchesBetween = vi.fn<FixturesProvider['matchesBetween']>(() => Promise.resolve([]));
  const provider: FixturesProvider = {
    currentSeason: () => Promise.reject(new Error('not used')),
    matchesBetween,
  };
  return { provider, matchesBetween };
};

describe('refreshLiveScores', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  // A fresh database each time: the limit and the "is a match on" check are app-wide.
  beforeEach(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterEach(async () => {
    await connection.close();
  });

  const matchKickedOff = async (hoursAgo: number) => {
    const round = await make.round();
    await make.match({
      roundId: round.id,
      kickoffAt: new Date(now.getTime() - hoursAgo * 3_600_000),
    });
  };

  it('does nothing without a provider key', async () => {
    await matchKickedOff(1);
    const afterScores = vi.fn(() => Promise.resolve());

    const outcome = await refreshLiveScores({
      db: connection.db,
      provider: undefined,
      now,
      afterScores,
    });

    expect(outcome).toBe('off');
    expect(afterScores).not.toHaveBeenCalled();
  });

  it('asks the provider nothing when no match is on', async () => {
    await matchKickedOff(-2);
    const { provider, matchesBetween } = fakeProvider();
    const afterScores = vi.fn(() => Promise.resolve());

    const outcome = await refreshLiveScores({ db: connection.db, provider, now, afterScores });

    expect(outcome).toBe('no-match');
    expect(matchesBetween).not.toHaveBeenCalled();
    expect(afterScores).not.toHaveBeenCalled();
  });

  it('runs once picks have closed though the first match was moved later (#641)', async () => {
    const round = await make.round();
    await make.match({ roundId: round.id, kickoffAt: later(7200) });
    await connection.db
      .insert(schema.rounds)
      .values(round)
      .onConflictDoUpdate({ target: schema.rounds.id, set: { closesBy: now } });
    const { provider } = fakeProvider();
    const afterScores = vi.fn(() => Promise.resolve());

    const outcome = await refreshLiveScores({ db: connection.db, provider, now, afterScores });

    expect(outcome).toBe('updated');
    expect(afterScores).toHaveBeenCalledTimes(1);
  });

  it('saves the final score hours after full time when nothing saved it before (#700)', async () => {
    const kickoffAt = later(-3.5 * 3600);
    const round = await make.round();
    await make.match({
      roundId: round.id,
      kickoffAt,
      externalId: 'villa-liverpool',
      status: 'live',
    });
    const { provider, matchesBetween } = fakeProvider();
    matchesBetween.mockResolvedValue([
      {
        externalId: 'villa-liverpool',
        round: round.number,
        kickoffAt,
        status: 'finished',
        homeTeamExternalId: '58',
        awayTeamExternalId: '64',
        homeTeamCode: 'AVL',
        awayTeamCode: 'LIV',
        score: { home: 2, away: 5 },
        clock: null,
      },
    ]);

    await refreshLiveScores({
      db: connection.db,
      provider,
      now,
      afterScores: () => Promise.resolve(),
    });

    const [match] = await listRoundMatches(connection.db, round.id);
    expect(match).toMatchObject({ status: 'finished', result: { homeScore: 2, awayScore: 5 } });
  });

  it('updates once a minute at most while a match is on', async () => {
    await matchKickedOff(1);
    const { provider, matchesBetween } = fakeProvider();
    const afterScores = vi.fn(() => Promise.resolve());
    const run = (at: Date) =>
      refreshLiveScores({ db: connection.db, provider, now: at, afterScores });

    expect(await run(now)).toBe('updated');
    expect(await run(later(30))).toBe('limited');
    expect(await run(later(61))).toBe('updated');

    expect(matchesBetween).toHaveBeenCalledTimes(2);
    expect(matchesBetween).toHaveBeenCalledWith('PL', '2026-12-12', '2026-12-12');
    expect(afterScores).toHaveBeenCalledTimes(2);
  });

  it('lets only one of two pages opened at the same moment update', async () => {
    await matchKickedOff(1);
    const { provider, matchesBetween } = fakeProvider();
    const afterScores = vi.fn(() => Promise.resolve());
    const run = () => refreshLiveScores({ db: connection.db, provider, now, afterScores });

    const outcomes = await Promise.all([run(), run()]);

    expect(outcomes.sort()).toEqual(['limited', 'updated']);
    expect(matchesBetween).toHaveBeenCalledTimes(1);
  });
});

describe('refreshForPage', () => {
  const setup = (overdue: () => Promise<boolean>) => {
    const events: string[] = [];
    const queued: (() => Promise<void>)[] = [];
    let finish: () => void = vi.fn();
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const update = vi.fn(async () => {
      await finished;
      events.push('updated');
    });
    const page = refreshForPage({
      overdue,
      update,
      afterPage: (work) => queued.push(work),
      waitMs: 20,
    }).then(() => events.push('page'));
    return { events, queued, update, page, finish };
  };

  it('waits for the update when a match should be over', async () => {
    const { events, update, page, finish } = setup(() => Promise.resolve(true));
    finish();
    await page;

    expect(events).toEqual(['updated', 'page']);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('stops waiting for a slow update, which still finishes after the page', async () => {
    const { events, queued, update, page, finish } = setup(() => Promise.resolve(true));
    await page;
    expect(events).toEqual(['page']);

    finish();
    await Promise.all(queued.map((work) => work()));
    expect(events).toEqual(['page', 'updated']);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no match is overdue', () => Promise.resolve(false)],
    ['the check fails', () => Promise.reject(new Error('no database'))],
  ])('leaves the update for after the page when %s', async (_, overdue) => {
    const { queued, update, page } = setup(overdue);
    await page;

    expect(update).not.toHaveBeenCalled();
    expect(queued).toEqual([update]);
  });
});
