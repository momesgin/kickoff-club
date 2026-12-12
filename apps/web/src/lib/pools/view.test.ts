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
  it('shows the current pool as a card with rank, points, picks and what to do next', () => {
    expect(yourPools([sunday, work], 'sunday', now).current).toEqual({
      name: 'Sunday Picks',
      meta: 'Premier League 2026/27 · 12 players',
      admin: true,
      stats: [
        { value: '1st', label: 'Your rank' },
        { value: '87', label: 'Points' },
        { value: '6 of 10', label: 'Picked' },
      ],
      action: { label: 'Finish your picks · 1d 16h left', href: '/pools/sunday/picks' },
    });
  });

  it('lists the other pools as rows with place and picks', () => {
    expect(yourPools([sunday, work], 'sunday', now).others).toEqual([
      {
        name: 'Work pool',
        meta: 'Premier League · =3rd of 8 · all 10 picked',
        href: '/pools/work/picks',
        admin: false,
      },
    ]);
  });

  it("puts each pool's logo on its card and row", () => {
    const view = yourPools(
      [
        { ...sunday, logo: { fallback: 'premier-league' } },
        { ...work, logo: { fallback: 'premier-league', src: '/pools/work/logo?v=1' } },
      ],
      'sunday',
      now,
    );
    expect(view.current?.logo).toEqual({ fallback: 'premier-league' });
    expect(view.others[0]?.logo).toEqual({
      fallback: 'premier-league',
      src: '/pools/work/logo?v=1',
    });
  });

  it('makes the first pool current when the remembered one is gone', () => {
    const view = yourPools([sunday, work], 'left-long-ago', now);
    expect(view.current?.name).toBe('Sunday Picks');
    expect(view.others.map((row) => row.name)).toEqual(['Work pool']);
  });

  it('says Make when nothing is picked and Open pool when nothing is owed', () => {
    const none = { ...sunday, round: { ...round, picked: 0 } };
    expect(yourPools([none], 'sunday', now).current?.action?.label).toBe(
      'Make your picks · 1d 16h left',
    );
    expect(yourPools([work], 'work', now).current?.action?.label).toBe('Open pool');
    const locked = {
      ...sunday,
      round: { ...round, window: { state: 'locked', deadline } },
    } as const;
    expect(yourPools([locked], 'sunday', now).current?.action?.label).toBe('Open pool');
  });

  it('leaves out stats a new pool doesn’t have yet', () => {
    const { place: _place, round: _round, ...rest } = sunday;
    const fresh: PoolOverview = { ...rest, playerCount: 1 };
    const view = yourPools([fresh], undefined, now);
    expect(view.current).not.toHaveProperty('stats');
    expect(view.current?.meta).toBe('Premier League 2026/27 · 1 player');
    expect(yourPools([work, fresh], 'work', now).others[0]?.meta).toBe('Premier League · 1 player');
  });

  it('is empty for a player with no pool', () => {
    expect(yourPools([], undefined, now)).toEqual({ others: [] });
  });
});
