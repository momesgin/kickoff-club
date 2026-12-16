import { describe, expect, it } from 'vitest';

import {
  outcomeOf,
  pickableSides,
  readPick,
  scorePick,
  sidesToOffer,
  totalScores,
  winningSide,
} from './scoring.ts';

import type { PickScore, ScoredMatch, ScoringRules, Side } from './types.ts';

const homeAway: ScoringRules = {
  pickStyle: 'home_away',
  pointsPerCorrectPick: 1,
  missedPickPoints: 0,
};
const homeDrawAway: ScoringRules = { ...homeAway, pickStyle: 'home_draw_away' };

const finished = (home: number, away: number): ScoredMatch => ({
  status: 'finished',
  score: { home, away },
});

describe('pickableSides', () => {
  it('offers home and away only in a home/away league', () => {
    expect(pickableSides('home_away')).toEqual(['home', 'away']);
  });

  it('offers a draw in a home/draw/away league', () => {
    expect(pickableSides('home_draw_away')).toEqual(['home', 'draw', 'away']);
  });
});

describe('sidesToOffer', () => {
  it('offers a draw when any league has one', () => {
    expect(sidesToOffer(['home_away', 'home_draw_away'])).toEqual(['home', 'draw', 'away']);
  });

  it('offers home and away when every league is home/away, or there are none', () => {
    expect(sidesToOffer(['home_away', 'home_away'])).toEqual(['home', 'away']);
    expect(sidesToOffer([])).toEqual(['home', 'away']);
  });
});

describe('readPick', () => {
  it('reads a draw pick as away in a home/away league', () => {
    expect(readPick('home_away', 'draw')).toBe('away');
    expect(readPick('home_away', 'home')).toBe('home');
  });

  it('keeps every pick as it is in a home/draw/away league', () => {
    expect(readPick('home_draw_away', 'draw')).toBe('draw');
  });
});

describe('outcomeOf', () => {
  it.each([
    [2, 1, 'home'],
    [0, 3, 'away'],
    [1, 1, 'draw'],
    [0, 0, 'draw'],
  ] as const)('reads %i-%i as %s', (home, away, outcome) => {
    expect(outcomeOf({ home, away })).toBe(outcome);
  });

  it.each([
    [-1, 0],
    [0, 1.5],
    [Number.NaN, 0],
  ])('rejects the impossible score %d-%d', (home, away) => {
    expect(() => outcomeOf({ home, away })).toThrow(RangeError);
  });
});

describe('winningSide', () => {
  it('gives a draw to the away pick in a home/away league', () => {
    expect(winningSide('home_away', { home: 2, away: 2 })).toBe('away');
  });

  it('keeps a draw as a draw in a home/draw/away league', () => {
    expect(winningSide('home_draw_away', { home: 2, away: 2 })).toBe('draw');
  });

  it('leaves wins alone in both styles', () => {
    expect(winningSide('home_away', { home: 3, away: 0 })).toBe('home');
    expect(winningSide('home_draw_away', { home: 0, away: 1 })).toBe('away');
  });
});

describe('scorePick in a home/away league', () => {
  it.each<[number, number, Side, PickScore['kind']]>([
    [2, 0, 'home', 'correct'],
    [2, 0, 'away', 'wrong'],
    [0, 2, 'away', 'correct'],
    [0, 2, 'home', 'wrong'],
    [1, 1, 'away', 'correct'],
    [1, 1, 'home', 'wrong'],
  ])('scores %i-%i picked %s as %s', (home, away, pick, kind) => {
    expect(scorePick(homeAway, finished(home, away), pick).kind).toBe(kind);
  });

  it('counts a draw pick made for another league as away', () => {
    expect(scorePick(homeAway, finished(1, 1), 'draw')).toEqual({ kind: 'correct', points: 1 });
    expect(scorePick(homeAway, finished(0, 2), 'draw').kind).toBe('correct');
    expect(scorePick(homeAway, finished(2, 0), 'draw').kind).toBe('wrong');
  });

  it('scores one draw pick in both kinds of league', () => {
    const draw = finished(1, 1);
    expect(scorePick(homeAway, draw, 'draw').kind).toBe('correct');
    expect(scorePick(homeDrawAway, draw, 'draw').kind).toBe('correct');
    const awayWin = finished(0, 1);
    expect(scorePick(homeAway, awayWin, 'draw').kind).toBe('correct');
    expect(scorePick(homeDrawAway, awayWin, 'draw').kind).toBe('wrong');
  });
});

describe('scorePick in a home/draw/away league', () => {
  it('rewards a draw pick on a draw', () => {
    expect(scorePick(homeDrawAway, finished(1, 1), 'draw')).toEqual({ kind: 'correct', points: 1 });
  });

  it('no longer gives a draw to the away pick', () => {
    expect(scorePick(homeDrawAway, finished(1, 1), 'away')).toEqual({ kind: 'wrong', points: 0 });
  });

  it('marks a draw pick wrong when someone wins', () => {
    expect(scorePick(homeDrawAway, finished(1, 0), 'draw').kind).toBe('wrong');
  });
});

describe('scorePick points', () => {
  it('pays the league’s points per correct pick', () => {
    const rules = { ...homeAway, pointsPerCorrectPick: 3 };
    expect(scorePick(rules, finished(2, 1), 'home')).toEqual({ kind: 'correct', points: 3 });
    expect(scorePick(rules, finished(2, 1), 'away')).toEqual({ kind: 'wrong', points: 0 });
  });

  it('scores a missed pick as zero by default', () => {
    expect(scorePick(homeAway, finished(2, 1), null)).toEqual({ kind: 'missed', points: 0 });
  });

  it('uses the league’s points for a missed pick when it sets some', () => {
    const rules = { ...homeAway, missedPickPoints: 1 };
    expect(scorePick(rules, finished(2, 1), null)).toEqual({ kind: 'missed', points: 1 });
  });

  it.each([
    { pointsPerCorrectPick: 0 },
    { pointsPerCorrectPick: 1.5 },
    { missedPickPoints: -1 },
    { missedPickPoints: 0.5 },
  ])('rejects rules out of range: %o', (override) => {
    expect(() => scorePick({ ...homeAway, ...override }, finished(1, 0), 'home')).toThrow(
      RangeError,
    );
  });
});

describe('scorePick before and around the final whistle', () => {
  it.each(['scheduled', 'live', 'postponed'] as const)('leaves a %s match pending', (status) => {
    expect(scorePick(homeAway, { status }, 'home')).toEqual({ kind: 'pending', points: 0 });
    expect(scorePick(homeAway, { status }, null).kind).toBe('pending');
  });

  it('ignores a live score until the match is finished', () => {
    const live: ScoredMatch = { status: 'live', score: { home: 1, away: 0 } };
    expect(scorePick(homeAway, live, 'home').kind).toBe('pending');
  });

  it('waits for the score when a match is marked finished without one', () => {
    expect(scorePick(homeAway, { status: 'finished' }, 'home').kind).toBe('pending');
  });

  it('scores a postponed match with the original pick once it is played', () => {
    const pick: Side = 'away';
    expect(scorePick(homeAway, { status: 'postponed' }, pick).kind).toBe('pending');
    expect(scorePick(homeAway, finished(0, 1), pick)).toEqual({ kind: 'correct', points: 1 });
  });

  it('voids a cancelled match for everyone, picked or not', () => {
    const cancelled: ScoredMatch = { status: 'cancelled', score: { home: 1, away: 0 } };
    expect(scorePick(homeAway, cancelled, 'home')).toEqual({ kind: 'void', points: 0 });
    expect(scorePick(homeAway, cancelled, null)).toEqual({ kind: 'void', points: 0 });
  });
});

describe('totalScores', () => {
  it('adds up points and counts each kind, skipping pending and void', () => {
    const scores: PickScore[] = [
      { kind: 'correct', points: 3 },
      { kind: 'correct', points: 3 },
      { kind: 'wrong', points: 0 },
      { kind: 'missed', points: 1 },
      { kind: 'pending', points: 0 },
      { kind: 'void', points: 0 },
    ];
    expect(totalScores(scores)).toEqual({ points: 7, correct: 2, wrong: 1, missed: 1 });
  });

  it('starts from zero', () => {
    expect(totalScores([])).toEqual({ points: 0, correct: 0, wrong: 0, missed: 0 });
  });
});
