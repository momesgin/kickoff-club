import { describe, expect, it } from 'vitest';

import {
  EXACT_SCORE_POINTS,
  isPickableScore,
  MAX_PICK_GOALS,
  outcomeOf,
  RIGHT_RESULT_POINTS,
  scorePick,
  tapForScore,
  totalScores,
  winningSide,
} from './scoring.ts';

import type { PlayerPick, PickScore, ScoredMatch, ScoringRules, Tap } from './types.ts';

const homeAway: ScoringRules = {
  pickStyle: 'home_away',
  pointsPerCorrectPick: 1,
  missedPickPoints: 0,
};
const score: ScoringRules = { ...homeAway, pickStyle: 'score' };

const finished = (home: number, away: number): ScoredMatch => ({
  status: 'finished',
  score: { home, away },
});
const tapped = (tap: Tap): PlayerPick => ({ tap, score: null });
const typed = (home: number, away: number, tap: Tap | null = null): PlayerPick => ({
  tap,
  score: { home, away },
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
  it('gives a draw to the away tap in a home/away league', () => {
    expect(winningSide('home_away', { home: 2, away: 2 })).toBe('away');
  });

  it('keeps a draw as a draw in a score league', () => {
    expect(winningSide('score', { home: 2, away: 2 })).toBe('draw');
  });

  it('leaves wins alone in both styles', () => {
    expect(winningSide('home_away', { home: 3, away: 0 })).toBe('home');
    expect(winningSide('score', { home: 0, away: 1 })).toBe('away');
  });
});

describe('tapForScore', () => {
  it('fills Home for a home win, and Away for a draw or an away win', () => {
    expect(tapForScore({ home: 2, away: 1 })).toBe('home');
    expect(tapForScore({ home: 1, away: 1 })).toBe('away');
    expect(tapForScore({ home: 0, away: 1 })).toBe('away');
  });
});

describe('isPickableScore', () => {
  it('takes whole numbers from 0 to the most goals', () => {
    expect(isPickableScore({ home: 0, away: 0 })).toBe(true);
    expect(isPickableScore({ home: MAX_PICK_GOALS, away: 3 })).toBe(true);
  });

  it.each([
    [MAX_PICK_GOALS + 1, 0],
    [0, -1],
    [1.5, 0],
    [0, Number.NaN],
  ])('turns down %d-%d', (home, away) => {
    expect(isPickableScore({ home, away })).toBe(false);
  });
});

describe('scorePick in a score league', () => {
  it('pays 3 for the exact score', () => {
    expect(scorePick(score, finished(2, 1), typed(2, 1))).toEqual({
      kind: 'exact',
      points: EXACT_SCORE_POINTS,
    });
    expect(scorePick(score, finished(0, 0), typed(0, 0)).kind).toBe('exact');
  });

  it.each([
    [2, 1, 3, 0],
    [1, 1, 2, 2],
    [0, 2, 1, 4],
  ])('pays 1 for the right result: %i-%i picked as %i-%i', (home, away, pickHome, pickAway) => {
    expect(scorePick(score, finished(home, away), typed(pickHome, pickAway))).toEqual({
      kind: 'result',
      points: RIGHT_RESULT_POINTS,
    });
  });

  it.each([
    [2, 1, 1, 1],
    [1, 1, 0, 1],
    [0, 2, 2, 0],
  ])('pays 0 for the wrong result: %i-%i picked as %i-%i', (home, away, pickHome, pickAway) => {
    expect(scorePick(score, finished(home, away), typed(pickHome, pickAway))).toEqual({
      kind: 'wrong',
      points: 0,
    });
  });

  it('marks no score as missed, even with a tap', () => {
    expect(scorePick(score, finished(2, 1), null)).toEqual({ kind: 'missed', points: 0 });
    expect(scorePick(score, finished(2, 1), tapped('home'))).toEqual({ kind: 'missed', points: 0 });
  });

  it('never reads the tap', () => {
    expect(scorePick(score, finished(2, 1), typed(2, 1, 'away')).kind).toBe('exact');
  });

  it('uses fixed points, whatever the points settings say', () => {
    const settings = { ...score, pointsPerCorrectPick: 5, missedPickPoints: 2 };
    expect(scorePick(settings, finished(2, 1), typed(2, 1)).points).toBe(3);
    expect(scorePick(settings, finished(2, 1), typed(1, 0)).points).toBe(1);
    expect(scorePick(settings, finished(2, 1), null).points).toBe(0);
  });

  it('ignores out-of-range points settings, since it never reads them', () => {
    const settings = { ...score, pointsPerCorrectPick: 0, missedPickPoints: -1 };
    expect(scorePick(settings, finished(2, 1), typed(2, 1)).kind).toBe('exact');
  });

  it.each([
    [MAX_PICK_GOALS + 1, 0],
    [-1, 0],
    [0.5, 1],
  ])('rejects the impossible picked score %d-%d', (home, away) => {
    expect(() => scorePick(score, finished(1, 0), typed(home, away))).toThrow(RangeError);
  });
});

describe('scorePick in a home/away league', () => {
  it.each<[number, number, Tap, PickScore['kind']]>([
    [2, 0, 'home', 'correct'],
    [2, 0, 'away', 'wrong'],
    [0, 2, 'away', 'correct'],
    [0, 2, 'home', 'wrong'],
    [1, 1, 'away', 'correct'],
    [1, 1, 'home', 'wrong'],
  ])('scores %i-%i tapped %s as %s', (home, away, tap, kind) => {
    expect(scorePick(homeAway, finished(home, away), tapped(tap)).kind).toBe(kind);
  });

  it('never reads the score', () => {
    expect(scorePick(homeAway, finished(2, 1), typed(2, 1, 'away')).kind).toBe('wrong');
    expect(scorePick(homeAway, finished(2, 1), typed(2, 1))).toEqual({ kind: 'missed', points: 0 });
  });

  it('pays the league’s points per correct tap', () => {
    const rules = { ...homeAway, pointsPerCorrectPick: 3 };
    expect(scorePick(rules, finished(2, 1), tapped('home'))).toEqual({
      kind: 'correct',
      points: 3,
    });
    expect(scorePick(rules, finished(2, 1), tapped('away'))).toEqual({ kind: 'wrong', points: 0 });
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
    expect(() => scorePick({ ...homeAway, ...override }, finished(1, 0), tapped('home'))).toThrow(
      RangeError,
    );
  });
});

describe('scorePick before and around the final whistle', () => {
  it.each(['scheduled', 'live', 'postponed'] as const)('leaves a %s match pending', (status) => {
    expect(scorePick(homeAway, { status }, tapped('home'))).toEqual({ kind: 'pending', points: 0 });
    expect(scorePick(score, { status }, typed(1, 0)).kind).toBe('pending');
    expect(scorePick(homeAway, { status }, null).kind).toBe('pending');
  });

  it('ignores a live score until the match is finished', () => {
    const live: ScoredMatch = { status: 'live', score: { home: 1, away: 0 } };
    expect(scorePick(score, live, typed(1, 0)).kind).toBe('pending');
  });

  it('waits for the score when a match is marked finished without one', () => {
    expect(scorePick(score, { status: 'finished' }, typed(1, 0)).kind).toBe('pending');
  });

  it('scores a postponed match with the original pick once it is played', () => {
    const pick = typed(0, 1);
    expect(scorePick(score, { status: 'postponed' }, pick).kind).toBe('pending');
    expect(scorePick(score, finished(0, 1), pick)).toEqual({ kind: 'exact', points: 3 });
  });

  it('voids a cancelled match for everyone, picked or not', () => {
    const cancelled: ScoredMatch = { status: 'cancelled', score: { home: 1, away: 0 } };
    expect(scorePick(score, cancelled, typed(1, 0))).toEqual({ kind: 'void', points: 0 });
    expect(scorePick(homeAway, cancelled, null)).toEqual({ kind: 'void', points: 0 });
  });
});

describe('totalScores', () => {
  it('adds up points and counts each kind, skipping pending and void', () => {
    const scores: PickScore[] = [
      { kind: 'exact', points: 3 },
      { kind: 'result', points: 1 },
      { kind: 'result', points: 1 },
      { kind: 'wrong', points: 0 },
      { kind: 'missed', points: 0 },
      { kind: 'pending', points: 0 },
      { kind: 'void', points: 0 },
    ];
    expect(totalScores(scores)).toEqual({ points: 5, exact: 1, correct: 3, wrong: 1, missed: 1 });
  });

  it('counts right taps as correct in a home/away league', () => {
    const scores: PickScore[] = [
      { kind: 'correct', points: 2 },
      { kind: 'missed', points: 1 },
    ];
    expect(totalScores(scores)).toEqual({ points: 3, exact: 0, correct: 1, wrong: 0, missed: 1 });
  });

  it('starts from zero', () => {
    expect(totalScores([])).toEqual({ points: 0, exact: 0, correct: 0, wrong: 0, missed: 0 });
  });
});
