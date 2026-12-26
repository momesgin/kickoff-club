import { describe, expect, it } from 'vitest';

import { createDemoProvider, DEMO_OPEN_ROUND } from './provider.ts';

// A Tuesday evening in Vancouver.
const now = new Date('2026-12-23T04:00:00Z');

describe('demo fixtures', () => {
  it('has every club play every other club home and away once', async () => {
    const season = await createDemoProvider({ now }).currentSeason('PL');
    expect(season.teams).toHaveLength(20);
    expect(season.matches).toHaveLength(380);
    const pairs = new Set(season.matches.map((m) => `${m.homeTeamCode}-${m.awayTeamCode}`));
    expect(pairs.size).toBe(380);
    for (let round = 1; round <= 38; round += 1) {
      const clubs = season.matches
        .filter((m) => m.round === round)
        .flatMap((m) => [m.homeTeamCode, m.awayTeamCode]);
      expect(new Set(clubs).size).toBe(20);
    }
  });

  it('plays the rounds before the open one, and opens the next Saturday two days on', async () => {
    const { matches } = await createDemoProvider({ now }).currentSeason('PL');
    const before = matches.filter((m) => m.round < DEMO_OPEN_ROUND);
    expect(before.every((m) => m.status === 'finished' && m.score !== null)).toBe(true);
    expect(before.every((m) => m.kickoffAt < now)).toBe(true);
    const open = matches.filter((m) => m.round === DEMO_OPEN_ROUND);
    expect(open.every((m) => m.status === 'scheduled' && m.score === null)).toBe(true);
    const first = Math.min(...open.map((m) => m.kickoffAt.getTime()));
    expect(new Date(first).toISOString()).toBe('2026-12-26T12:30:00.000Z');
  });

  it('gives the same scores for the same seed, whatever the day', async () => {
    const scores = async (day: string, seed?: number) =>
      (await createDemoProvider({ now: new Date(day), seed }).currentSeason('PL')).matches
        .filter((m) => m.round === 1)
        .map((m) => m.score);
    expect(await scores('2026-12-23T04:00:00Z')).toEqual(await scores('2027-01-05T10:00:00Z'));
    expect(await scores('2026-12-23T04:00:00Z')).not.toEqual(
      await scores('2026-12-23T04:00:00Z', 2),
    );
  });

  it('gives the matches of the days asked for', async () => {
    const provider = createDemoProvider({ now });
    const matches = await provider.matchesBetween('PL', '2026-12-26', '2026-12-26');
    expect(matches).toHaveLength(6);
  });
});
