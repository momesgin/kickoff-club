import { describe, expect, it } from 'vitest';

import { yourPools } from './view.ts';

import type { PoolOverview } from './view.ts';

const now = new Date('2026-12-11T20:00:00Z');
const deadline = new Date('2026-12-13T12:30:00Z');

const round = {
  window: { state: 'open', deadline },
  picked: 6,
  total: 10,
} as const;

const sunday: PoolOverview = {
  poolId: 'sunday',
  poolName: 'Sunday Picks',
  role: 'admin',
  competitionName: 'Premier League',
  seasonName: '2026/27',
  playerCount: 12,
  place: { rank: 1, totalPoints: 87, shared: false },
  round,
};

const work: PoolOverview = {
  poolId: 'work',
  poolName: 'Work pool',
  role: 'player',
  competitionName: 'Premier League',
  seasonName: '2026/27',
  playerCount: 8,
  place: { rank: 3, totalPoints: 64, shared: true },
  round: { ...round, picked: 10 },
};

describe('yourPools', () => {
  it('shows every pool as a row, the one opened last first', () => {
    expect(yourPools([work, sunday], 'sunday', now).rows).toEqual([
      {
        name: 'Sunday Picks',
        meta: 'Premier League · 1st of 12 · 6 of 10 picked · 1d 16h left',
        href: '/pools/sunday/picks',
        admin: true,
      },
      {
        name: 'Work pool',
        meta: 'Premier League · =3rd of 8 · all 10 picked',
        href: '/pools/work/picks',
        admin: false,
      },
    ]);
  });

  it("puts each pool's logo on its row", () => {
    const view = yourPools(
      [
        { ...sunday, logo: { fallback: 'premier-league' } },
        { ...work, logo: { fallback: 'premier-league', src: '/pools/work/logo?v=1' } },
      ],
      'sunday',
      now,
    );
    expect(view.rows.map((row) => row.logo)).toEqual([
      { fallback: 'premier-league' },
      { fallback: 'premier-league', src: '/pools/work/logo?v=1' },
    ]);
  });

  it('keeps the order when the remembered pool is gone', () => {
    const view = yourPools([sunday, work], 'left-long-ago', now);
    expect(view.rows.map((row) => row.name)).toEqual(['Sunday Picks', 'Work pool']);
  });

  it('says how long is left only while picks are owed', () => {
    const none = { ...sunday, round: { ...round, picked: 0 } };
    expect(yourPools([none], 'sunday', now).rows[0]?.meta).toBe(
      'Premier League · 1st of 12 · 0 of 10 picked · 1d 16h left',
    );
    const locked = {
      ...sunday,
      round: { ...round, window: { state: 'locked', deadline } },
    } as const;
    expect(yourPools([locked], 'sunday', now).rows[0]?.meta).toBe('Premier League · 1st of 12');
  });

  it('shows the player count for a new pool with no place yet', () => {
    const { place: _place, round: _round, ...rest } = sunday;
    const fresh: PoolOverview = { ...rest, playerCount: 1 };
    expect(yourPools([fresh], undefined, now).rows[0]?.meta).toBe('Premier League · 1 player');
  });

  it('is empty for a player with no pool', () => {
    expect(yourPools([], undefined, now)).toEqual({ rows: [] });
  });
});
