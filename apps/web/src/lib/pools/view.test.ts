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
  poolName: 'Work league',
  role: 'player',
  competitionName: 'Premier League',
  seasonName: '2026/27',
  playerCount: 8,
  place: { rank: 3, totalPoints: 64, shared: true },
  round: { ...round, picked: 10 },
};

describe('yourPools', () => {
  it('shows every league as a row with the player’s place and points, opening on its table', () => {
    expect(yourPools([work, sunday], now).rows).toEqual([
      {
        name: 'Sunday Picks',
        meta: 'Premier League · 1st of 12 · 87 pts · 6 of 10 picked · 1d 16h left',
        href: '/leagues/sunday/table',
        leaveHref: '/leagues/sunday/leave',
        admin: true,
        access: 'private',
      },
      {
        name: 'Work league',
        meta: 'Premier League · =3rd of 8 · 64 pts · all 10 picked',
        href: '/leagues/work/table',
        leaveHref: '/leagues/work/leave',
        admin: false,
        access: 'private',
      },
    ]);
  });

  it('shows public leagues and EPL as public, the rest as private (#528)', () => {
    const epl: PoolOverview = { ...work, poolId: 'epl', poolName: 'EPL', kind: 'competition' };
    const open: PoolOverview = { ...sunday, poolId: 'open', visibility: 'public' };
    const view = yourPools([epl, open, work], now);
    expect(Object.fromEntries(view.rows.map((row) => [row.href, row.access]))).toEqual({
      '/leagues/epl/table': 'public',
      '/leagues/open/table': 'public',
      '/leagues/work/table': 'private',
    });
  });

  it("puts each league's logo on its row", () => {
    const view = yourPools(
      [
        { ...sunday, logo: { fallback: 'premier-league' } },
        { ...work, logo: { fallback: 'premier-league', src: '/leagues/work/logo?v=1' } },
      ],
      now,
    );
    expect(view.rows.map((row) => row.logo)).toEqual([
      { fallback: 'premier-league' },
      { fallback: 'premier-league', src: '/leagues/work/logo?v=1' },
    ]);
  });

  it('keeps the given order for leagues that owe no picks', () => {
    const picked = { ...sunday, round: { ...round, picked: 10 } };
    const view = yourPools([work, picked], now);
    expect(view.rows.map((row) => row.name)).toEqual(['Work league', 'Sunday Picks']);
  });

  it('says how long is left only while picks are owed', () => {
    const none = { ...sunday, round: { ...round, picked: 0 } };
    expect(yourPools([none], now).rows[0]?.meta).toBe(
      'Premier League · 1st of 12 · 87 pts · 0 of 10 picked · 1d 16h left',
    );
    const locked = {
      ...sunday,
      round: { ...round, window: { state: 'locked', deadline } },
    } as const;
    expect(yourPools([locked], now).rows[0]?.meta).toBe('Premier League · 1st of 12 · 87 pts');
  });

  it('shows the player count for a new league with no place yet', () => {
    const { place: _place, round: _round, ...rest } = sunday;
    const fresh: PoolOverview = { ...rest, playerCount: 1 };
    expect(yourPools([fresh], now).rows[0]?.meta).toBe('Premier League · 1 player');
  });

  it('moves a league whose season is over to the finished list (#412)', () => {
    const last = { ...work, finished: true, round: undefined } satisfies PoolOverview;
    const view = yourPools([last, sunday], now);
    expect(view.rows.map((row) => row.name)).toEqual(['Sunday Picks']);
    expect(view.shown).toBe(1);
    expect(view.finished).toEqual([
      {
        name: 'Work league',
        meta: 'Premier League 2026/27 · Finished =3rd of 8',
        href: '/leagues/work/table',
        leaveHref: '/leagues/work/leave',
        admin: false,
        access: 'private',
      },
    ]);
  });

  it('shows the first 6 of many finished leagues, like the leagues above', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...work,
      poolId: `old-${String(index)}`,
      finished: true,
    }));
    expect(yourPools(many, now).finishedShown).toBe(6);
    expect(yourPools(many.slice(0, 8), now).finishedShown).toBe(8);
  });

  it('gives the player count for a finished league with no place', () => {
    const { place: _place, ...unplaced } = work;
    const view = yourPools([{ ...unplaced, finished: true }], now);
    expect(view.rows).toEqual([]);
    expect(view.finished[0]?.meta).toBe('Premier League 2026/27 · Finished · 8 players');
  });

  it('is empty for a player with no league', () => {
    expect(yourPools([], now)).toEqual({
      rows: [],
      shown: 0,
      finished: [],
      finishedShown: 0,
    });
  });

  const pool = (name: string, overview: Partial<PoolOverview> = {}): PoolOverview => ({
    ...work,
    poolId: name.toLowerCase(),
    poolName: name,
    ...overview,
  });
  const owing = (name: string, hoursLeft: number) =>
    pool(name, {
      round: {
        window: { state: 'open', deadline: new Date(now.getTime() + hoursLeft * 3_600_000) },
        picked: 0,
        total: 10,
      },
    });
  const names = (view: ReturnType<typeof yourPools>) => view.rows.map((row) => row.name);

  it('puts the leagues that owe picks first, soonest deadline first', () => {
    const view = yourPools(
      [pool('Alpha'), owing('Bravo', 30), pool('Charlie'), owing('Delta', 2)],
      now,
    );
    expect(names(view)).toEqual(['Delta', 'Bravo', 'Alpha', 'Charlie']);
  });

  it('shows every league when there are 8 or fewer', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => pool(name));
    expect(yourPools(pools, now).shown).toBe(8);
  });

  it('shows the first 6 of many leagues', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map((name) => pool(name));
    const view = yourPools(pools, now);
    expect(view.rows).toHaveLength(9);
    expect(view.shown).toBe(6);
  });

  it('never hides a league that owes picks', () => {
    const pools = [
      pool('Home'),
      ...['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, index) => owing(name, index + 1)),
      pool('Z'),
      pool('Y'),
    ];
    const view = yourPools(pools, now);
    expect(view.shown).toBe(7);
    expect(names(view).slice(view.shown)).toEqual(['Home', 'Z', 'Y']);
  });

  it('gives a league like EPL no Leave link until its season ends (#450)', () => {
    const epl: PoolOverview = { ...work, poolId: 'epl', poolName: 'EPL', kind: 'competition' };
    expect(yourPools([epl], now).rows[0]).not.toHaveProperty('leaveHref');
    expect(yourPools([{ ...epl, finished: true }], now).finished[0]).toHaveProperty(
      'leaveHref',
      '/leagues/epl/leave',
    );
  });
});
