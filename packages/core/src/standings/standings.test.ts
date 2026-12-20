import { describe, expect, it } from 'vitest';

import { computeStandings, movement, placeLabel, rankByPoints } from './standings.ts';

import type { PlayerPick } from '../scoring/types.ts';
import type { StandingsInput } from './standings.ts';

const rules = { pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 } as const;

const picks = (entries: Record<string, Record<string, PlayerPick['tap'] | PlayerPick>>) =>
  new Map(
    Object.entries(entries).map(([player, byMatch]) => [
      player,
      new Map(
        Object.entries(byMatch).map(([match, pick]) => [
          match,
          typeof pick === 'string' || pick === null ? { tap: pick, score: null } : pick,
        ]),
      ),
    ]),
  );

const input = (overrides: Partial<StandingsInput> = {}): StandingsInput => ({
  rules,
  players: ['ana', 'ben', 'cy'],
  rounds: [
    {
      id: 'r1',
      matches: [
        { id: 'm1', status: 'finished', score: { home: 2, away: 0 } },
        { id: 'm2', status: 'finished', score: { home: 1, away: 1 } },
      ],
    },
    {
      id: 'r2',
      matches: [
        { id: 'm3', status: 'finished', score: { home: 0, away: 1 } },
        { id: 'm4', status: 'live', score: { home: 3, away: 0 } },
      ],
    },
  ],
  picks: picks({
    ana: { m1: 'home', m2: 'home', m3: 'away', m4: 'home' },
    ben: { m1: 'home', m2: 'away', m3: 'home' },
    cy: { m3: 'away' },
  }),
  ...overrides,
});

describe('computeStandings', () => {
  it('scores each round, keeps a running total and ranks after every round', () => {
    expect(computeStandings(input())).toEqual([
      // Round 1: a draw counts for the away pick (home_away).
      {
        roundId: 'r1',
        membershipId: 'ana',
        roundPoints: 1,
        exact: 0,
        correct: 1,
        wrong: 1,
        missed: 0,
        totalPoints: 1,
        rank: 2,
      },
      {
        roundId: 'r1',
        membershipId: 'ben',
        roundPoints: 2,
        exact: 0,
        correct: 2,
        wrong: 0,
        missed: 0,
        totalPoints: 2,
        rank: 1,
      },
      {
        roundId: 'r1',
        membershipId: 'cy',
        roundPoints: 0,
        exact: 0,
        correct: 0,
        wrong: 0,
        missed: 2,
        totalPoints: 0,
        rank: 3,
      },
      // Round 2: the live match doesn't count yet.
      {
        roundId: 'r2',
        membershipId: 'ana',
        roundPoints: 1,
        exact: 0,
        correct: 1,
        wrong: 0,
        missed: 0,
        totalPoints: 2,
        rank: 1,
      },
      {
        roundId: 'r2',
        membershipId: 'ben',
        roundPoints: 0,
        exact: 0,
        correct: 0,
        wrong: 1,
        missed: 0,
        totalPoints: 2,
        rank: 1,
      },
      {
        roundId: 'r2',
        membershipId: 'cy',
        roundPoints: 1,
        exact: 0,
        correct: 1,
        wrong: 0,
        missed: 0,
        totalPoints: 1,
        rank: 3,
      },
    ]);
  });

  it('gives the league’s points for a missed pick', () => {
    const rows = computeStandings(input({ rules: { ...rules, missedPickPoints: 1 } }));

    expect(rows.find((r) => r.roundId === 'r1' && r.membershipId === 'cy')).toMatchObject({
      roundPoints: 2,
      missed: 2,
    });
  });

  it('lists everyone at zero before any match finishes', () => {
    const rows = computeStandings(
      input({ rounds: [{ id: 'r1', matches: [{ id: 'm1', status: 'scheduled' }] }] }),
    );

    expect(rows.map((r) => [r.totalPoints, r.rank])).toEqual([
      [0, 1],
      [0, 1],
      [0, 1],
    ]);
  });

  it('carries totals on from an earlier round, matching the whole table', () => {
    const whole = computeStandings(input());
    const firstRound = whole.filter((r) => r.roundId === 'r1');
    const [, secondRound] = input().rounds;

    const fromSecond = computeStandings(
      input({
        rounds: secondRound ? [secondRound] : [],
        startTotals: new Map(firstRound.map((r) => [r.membershipId, r.totalPoints])),
      }),
    );

    expect(fromSecond).toEqual(whole.filter((r) => r.roundId === 'r2'));
  });

  it('adds starting points to every total and ranks by them, leaving round points alone', () => {
    const rows = computeStandings(input({ startTotals: new Map([['cy', 5]]) }));

    expect(
      rows.map((r) => [r.roundId, r.membershipId, r.roundPoints, r.totalPoints, r.rank]),
    ).toEqual([
      ['r1', 'ana', 1, 1, 3],
      ['r1', 'ben', 2, 2, 2],
      ['r1', 'cy', 0, 5, 1],
      ['r2', 'ana', 1, 2, 2],
      ['r2', 'ben', 0, 2, 2],
      ['r2', 'cy', 1, 6, 1],
    ]);
  });

  it('scores typed scores in a score league and counts exact scores', () => {
    const rows = computeStandings(
      input({
        rules: { ...rules, pickStyle: 'score' },
        picks: picks({
          ana: {
            m1: { tap: 'away', score: { home: 2, away: 0 } },
            m2: { tap: 'home', score: null },
          },
          ben: {
            m1: { tap: null, score: { home: 1, away: 0 } },
            m2: { tap: null, score: { home: 0, away: 0 } },
          },
          cy: { m1: 'home' },
        }),
      }),
    );

    expect(
      rows
        .filter((r) => r.roundId === 'r1')
        .map((r) => [r.membershipId, r.roundPoints, r.exact, r.correct, r.wrong, r.missed, r.rank]),
    ).toEqual([
      // ana: exact 2-0, and no score for m2 (a tap alone counts for nothing here).
      ['ana', 3, 1, 1, 0, 1, 1],
      // ben: right result 1-0, and 0-0 is a right result on 1-1.
      ['ben', 2, 0, 2, 0, 0, 2],
      ['cy', 0, 0, 0, 0, 2, 3],
    ]);
  });

  it('returns nothing with no rounds or no players', () => {
    expect(computeStandings(input({ rounds: [] }))).toEqual([]);
    expect(computeStandings(input({ players: [] }))).toEqual([]);
  });
});

describe('rankByPoints', () => {
  it('shares a place on equal points and skips the next', () => {
    expect(rankByPoints([10, 8, 8, 5])).toEqual([1, 2, 2, 4]);
    expect(rankByPoints([5, 10, 8, 8])).toEqual([4, 1, 2, 2]);
    expect(rankByPoints([3, 3, 3])).toEqual([1, 1, 1]);
    expect(rankByPoints([])).toEqual([]);
  });
});

describe('movement', () => {
  it('is positive for a climb, negative for a drop, zero for a first round', () => {
    expect(movement(2, 5)).toBe(3);
    expect(movement(4, 1)).toBe(-3);
    expect(movement(3, undefined)).toBe(0);
  });
});

describe('placeLabel', () => {
  it('says places the way people do', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map((rank) => placeLabel(rank))).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '101st',
    ]);
  });

  it('marks a shared place', () => {
    expect(placeLabel(2, true)).toBe('=2nd');
  });
});
