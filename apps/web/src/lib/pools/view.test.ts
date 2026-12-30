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
  seasonName: '2026/27',
  playerCount: 12,
  place: { rank: 1, totalPoints: 87, shared: false },
  round,
};

const work: PoolOverview = {
  poolId: 'work',
  poolName: 'Work league',
  role: 'player',
  seasonName: '2026/27',
  playerCount: 8,
  place: { rank: 3, totalPoints: 64, shared: true },
  round: { ...round, picked: 10 },
};

describe('yourPools', () => {
  it('shows every league as a row with only its player count, opening on its table (#546)', () => {
    expect(yourPools([work, sunday]).rows).toEqual([
      {
        name: 'Sunday Picks',
        meta: '12 players',
        href: '/leagues/sunday/table',
        menu: expect.any(Array) as unknown,
        admin: true,
        access: 'private',
        stats: { place: '1st', points: 87, picks: '6 of 10 picked' },
      },
      {
        name: 'Work league',
        meta: '8 players',
        href: '/leagues/work/table',
        menu: expect.any(Array) as unknown,
        admin: false,
        access: 'private',
        stats: { place: '=3rd', points: 64, picks: 'All 10 picks in' },
      },
    ]);
  });

  it('gives a new league its picks only, and none once the round is locked (#556)', () => {
    const { place: _place, ...fresh } = sunday;
    expect(yourPools([fresh]).rows[0]?.stats).toEqual({ picks: '6 of 10 picked' });
    const locked: PoolOverview = {
      ...fresh,
      round: { ...round, window: { state: 'locked', deadline } },
    };
    expect(yourPools([locked]).rows[0]?.stats).toBeUndefined();
  });

  it('gives a finished league its final place and points, but no picks (#556)', () => {
    const over: PoolOverview = { ...sunday, finished: true };
    expect(yourPools([over]).finished[0]?.stats).toEqual({ place: '1st', points: 87 });
  });

  it('shows public leagues and EPL as public, the rest as private (#528)', () => {
    const epl: PoolOverview = { ...work, poolId: 'epl', poolName: 'EPL', kind: 'competition' };
    const open: PoolOverview = { ...sunday, poolId: 'open', visibility: 'public' };
    const view = yourPools([epl, open, work]);
    expect(
      Object.fromEntries([...view.rows, ...view.publicRows].map((row) => [row.href, row.access])),
    ).toEqual({
      '/leagues/epl/table': 'public',
      '/leagues/open/table': 'public',
      '/leagues/work/table': 'private',
    });
  });

  it("puts each league's logo on its row", () => {
    const view = yourPools([
      { ...sunday, logo: { fallback: 'premier-league' } },
      { ...work, logo: { fallback: 'premier-league', src: '/leagues/work/logo?v=1' } },
    ]);
    expect(view.rows.map((row) => row.logo)).toEqual([
      { fallback: 'premier-league' },
      { fallback: 'premier-league', src: '/leagues/work/logo?v=1' },
    ]);
  });

  it('keeps the given order for leagues that owe no picks', () => {
    const picked = { ...sunday, round: { ...round, picked: 10 } };
    const view = yourPools([work, picked]);
    expect(view.rows.map((row) => row.name)).toEqual(['Work league', 'Sunday Picks']);
  });

  it('shows the player count for a new league with no place yet', () => {
    const { place: _place, round: _round, ...rest } = sunday;
    const fresh: PoolOverview = { ...rest, playerCount: 1 };
    expect(yourPools([fresh]).rows[0]?.meta).toBe('1 player');
  });

  it('moves a league whose season is over to the finished list (#412)', () => {
    const last = { ...work, finished: true, round: undefined } satisfies PoolOverview;
    const view = yourPools([last, sunday]);
    expect(view.rows.map((row) => row.name)).toEqual(['Sunday Picks']);
    expect(view.shown).toBe(1);
    expect(view.finished).toEqual([
      {
        name: 'Work league',
        meta: '8 players',
        href: '/leagues/work/table',
        menu: expect.any(Array) as unknown,
        admin: false,
        access: 'private',
        stats: { place: '=3rd', points: 64 },
      },
    ]);
  });

  it('shows the first 6 of many finished leagues, like the leagues above', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...work,
      poolId: `old-${String(index)}`,
      finished: true,
    }));
    expect(yourPools(many).finishedShown).toBe(6);
    expect(yourPools(many.slice(0, 8)).finishedShown).toBe(8);
  });

  it('gives a finished league its player count only, too', () => {
    const { place: _place, ...unplaced } = work;
    const view = yourPools([{ ...unplaced, finished: true }]);
    expect(view.rows).toEqual([]);
    expect(view.finished[0]?.meta).toBe('8 players');
  });

  it('is empty for a player with no league', () => {
    expect(yourPools([])).toEqual({
      rows: [],
      shown: 0,
      publicRows: [],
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
    const view = yourPools([pool('Alpha'), owing('Bravo', 30), pool('Charlie'), owing('Delta', 2)]);
    expect(names(view)).toEqual(['Delta', 'Bravo', 'Alpha', 'Charlie']);
  });

  it("lists private leagues first, then Kickoff Club's own, then other public ones (#677)", () => {
    const view = yourPools([
      { ...owing('Apples', 2), visibility: 'public' },
      pool('EPL', { kind: 'competition' }),
      pool('Family'),
      owing('Work', 30),
    ]);
    expect(names(view)).toEqual(['Work', 'Family']);
    expect(view.publicRows.map((row) => row.name)).toEqual(['EPL', 'Apples']);
  });

  it('shows every league when there are 8 or fewer', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => pool(name));
    expect(yourPools(pools).shown).toBe(8);
  });

  it('shows the first 6 of many leagues', () => {
    const pools = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map((name) => pool(name));
    const view = yourPools(pools);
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
    const view = yourPools(pools);
    expect(view.shown).toBe(7);
    expect(names(view).slice(view.shown)).toEqual(['Home', 'Z', 'Y']);
  });

  describe('the menu of a league (#681)', () => {
    const epl: PoolOverview = { ...work, poolId: 'epl', poolName: 'EPL', kind: 'competition' };
    const menu = (overview: PoolOverview) => {
      const { rows, publicRows, finished } = yourPools([overview]);
      return [...rows, ...publicRows, ...finished][0]?.menu;
    };
    const labels = (overview: PoolOverview) => menu(overview)?.map((item) => item.label);

    it('has the league’s tabs and Leave league for a player', () => {
      expect(menu(work)).toEqual([
        { label: 'Table', href: '/leagues/work/table' },
        { label: 'Picks', href: '/leagues/work/everyone' },
        { label: 'Leave league', href: '/leagues/work/leave', danger: true },
      ]);
    });

    it('adds Invite players and Manage for admins and co-admins', () => {
      const all = ['Table', 'Picks', 'Invite players', 'Manage', 'Leave league'];
      expect(labels(sunday)).toEqual(all);
      expect(labels({ ...sunday, role: 'co_admin' })).toEqual(all);
      expect(
        menu(sunday)
          ?.slice(2, 4)
          .map((item) => item.href),
      ).toEqual(['/leagues/sunday/invite', '/leagues/sunday/manage/matchweek']);
    });

    it('has no invites in a league like EPL, and no way to leave until its season ends (#450)', () => {
      expect(labels(epl)).toEqual(['Table', 'Picks']);
      expect(labels({ ...epl, role: 'admin' })).toEqual(['Table', 'Picks', 'Manage']);
      expect(labels({ ...epl, finished: true })).toEqual(['Table', 'Picks', 'Leave league']);
    });

    it('has no invites once the season is over (#412)', () => {
      expect(labels({ ...sunday, finished: true })).toEqual([
        'Table',
        'Picks',
        'Manage',
        'Leave league',
      ]);
    });
  });
});
