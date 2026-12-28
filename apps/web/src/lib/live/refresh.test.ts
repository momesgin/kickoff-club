// @vitest-environment node
import { schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshLiveScores } from './refresh.ts';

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
