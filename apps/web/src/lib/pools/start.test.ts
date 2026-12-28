// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { countsRound, startChoices } from './start.ts';

describe('countsRound', () => {
  it('counts every round in a league for the whole season', () => {
    expect(countsRound({ startsFromRound: null }, 1)).toBe(true);
  });

  it('counts from the round the league starts with', () => {
    expect([19, 20, 21].map((number) => countsRound({ startsFromRound: 20 }, number))).toEqual([
      false,
      true,
      true,
    ]);
  });
});

describe('startChoices', () => {
  const round = (number: number, deadline: string) => ({
    number,
    deadline: new Date(deadline),
    takesPoints: true,
  });

  it('offers every open round, with the one that locks next chosen', () => {
    // A match moved forward makes round 20 lock before round 19.
    const rounds = [
      round(19, '2027-01-09T12:30:00Z'),
      round(20, '2027-01-05T19:00:00Z'),
      round(24, '2027-02-06T12:30:00Z'),
    ];

    expect(startChoices({ seasonStarted: true, rounds }, 'Europe/London')).toEqual({
      seasonStarted: true,
      rounds: [
        { number: 19, locksAt: 'Sat 9 Jan, 12:30', takesPoints: true },
        { number: 20, locksAt: 'Tue 5 Jan, 19:00', takesPoints: true },
        { number: 24, locksAt: 'Sat 6 Feb, 12:30', takesPoints: true },
      ],
      next: 20,
    });
  });

  it('leaves out the first round before the season, as that is the whole season', () => {
    const rounds = [round(1, '2026-08-15T11:30:00Z'), round(2, '2026-08-22T11:30:00Z')];
    const choices = startChoices({ seasonStarted: false, rounds }, 'Europe/London');

    expect(choices.rounds.map(({ number }) => number)).toEqual([2]);
    expect(choices.next).toBe(2);
  });

  it('has nothing to choose once every round has locked', () => {
    expect(startChoices({ seasonStarted: true, rounds: [] }, 'Europe/London')).toEqual({
      seasonStarted: true,
      rounds: [],
      next: undefined,
    });
  });
});
