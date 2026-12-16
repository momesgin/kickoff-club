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
        leaveHref: '/pools/sunday/leave',
        admin: true,
      },
      {
        name: 'Work pool',
        meta: 'Premier League · =3rd of 8 · all 10 picked',
        href: '/pools/work/picks',
        leaveHref: '/pools/work/leave',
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

  it('moves a pool whose season is over to the finished list (#412)', () => {
    const last = { ...work, finished: true, round: undefined } satisfies PoolOverview;
    const view = yourPools([last, sunday], 'work', now);
    expect(view.rows.map((row) => row.name)).toEqual(['Sunday Picks']);
    expect(view.shown).toBe(1);
    expect(view.finished).toEqual([
      {
        name: 'Work pool',
        meta: 'Premier League 2026/27 · Finished =3rd of 8',
        href: '/pools/work/picks',
        leaveHref: '/pools/work/leave',
        admin: false,
      },
    ]);
  });

  it('shows the first 6 of many finished pools, like the pools above', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...work,
      poolId: `old-${String(index)}`,
      finished: true,
    }));
    expect(yourPools(many, undefined, now).finishedShown).toBe(6);
    expect(yourPools(many.slice(0, 8), undefined, now).finishedShown).toBe(8);
  });

  it('gives the player count for a finished pool with no place', () => {
    const { place: _place, ...unplaced } = work;
    const view = yourPools([{ ...unplaced, finished: true }], undefined, now);
    expect(view.rows).toEqual([]);
    expect(view.finished[0]?.meta).toBe('Premier League 2026/27 · Finished · 8 players');
  });

  it('is empty for a player with no pool', () => {
    expect(yourPools([], undefined, now)).toEqual({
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

  it('puts the pools that owe picks after the last opened one, soonest deadline first', () => {
    const view = yourPools(
      [pool('Alpha'), owing('Bravo', 30), pool('Charlie'), owing('Delta', 2)],
      'charlie',
      now,
    );
    expect(names(view)).toEqual(['Charlie', 'Delta', 'Bravo', 'Alpha']);
  });

  it('shows every pool when there are 8 or fewer', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => pool(name));
    expect(yourPools(pools, 'a', now).shown).toBe(8);
  });

  it('shows the first 6 of many pools', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map((name) => pool(name));
    const view = yourPools(pools, 'a', now);
    expect(view.rows).toHaveLength(9);
    expect(view.shown).toBe(6);
  });

  it('never hides a pool that owes picks', () => {
    const pools = [
      pool('Home'),
      ...['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, index) => owing(name, index + 1)),
      pool('Z'),
      pool('Y'),
    ];
    const view = yourPools(pools, 'home', now);
    expect(view.shown).toBe(8);
    expect(names(view).slice(view.shown)).toEqual(['Z', 'Y']);
  });
});
