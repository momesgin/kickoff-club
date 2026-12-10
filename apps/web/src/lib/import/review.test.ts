// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseChoice, resolvePicks, reviewView } from './review.ts';

import type { ImportPlan } from '@kickoff/import';

const plan: ImportPlan = {
  rounds: [
    { number: 1, found: 2, columns: 2, notFound: [], screenshots: 1 },
    { number: 2, found: 1, columns: 2, notFound: ['Leeds v Wolves'], screenshots: 2 },
    { number: 3, found: 2, columns: 2, notFound: [], screenshots: 1, skipped: 'not-locked' },
  ],
  unplaced: 1,
  unreadable: 2,
  names: [
    { key: 'robin', written: 'Robin', suggestion: 'you', picks: 2 },
    { key: 'sal', written: 'Sal', suggestion: null, picks: 1 },
    { key: 'sal toosi', written: 'Sal Toosi', suggestion: null, picks: 2 },
  ],
  picks: [
    { name: 'robin', matchId: 'm1', side: 'home' },
    { name: 'robin', matchId: 'm2', side: 'away' },
    { name: 'sal', matchId: 'm1', side: 'away' },
    { name: 'sal toosi', matchId: 'm1', side: 'home' },
    { name: 'sal toosi', matchId: 'm2', side: 'draw' },
  ],
};
const players = [
  { membershipId: 'you', name: 'Robin Park' },
  { membershipId: 'kim', name: 'Kim' },
];

describe('reviewView', () => {
  const view = reviewView(plan, players, 'Matchweek');

  it('lists the rounds found and the problems in plain words', () => {
    expect(view.rounds.map((round) => [round.label, round.hint])).toEqual([
      ['Matchweek 1', '2 of 2 matches found'],
      [
        'Matchweek 2',
        '1 of 2 matches found · not found: Leeds v Wolves · 2 screenshots, the last one used',
      ],
      ['Matchweek 3', 'Not saved: picks for it aren’t closed yet'],
    ]);
    expect(view.notes).toEqual([
      '1 picks grid matched no fixtures this season, so it’s left out.',
      '2 picks couldn’t be read and will count as missed.',
    ]);
    expect(view.save).toBe('Save Matchweeks 1 to 2');
  });

  it('suggests a member where one fits and a new player otherwise', () => {
    const [robin, sal] = view.names;
    expect(robin?.chosen).toBe('member:you');
    expect(sal?.chosen).toBe('new');
    expect(sal?.options.map((option) => option.label)).toEqual([
      'Kim',
      'Robin Park',
      'New imported player: Sal',
      'Same as Sal Toosi',
      'Leave out',
    ]);
  });

  it('has nothing to save when no round can be', () => {
    expect(reviewView({ ...plan, rounds: [], picks: [] }, players, 'Round').save).toBeNull();
  });
});

describe('resolvePicks', () => {
  it('maps names to members, new players and merged names', () => {
    const choices: Record<string, string> = {
      robin: 'member:you',
      sal: 'same:sal toosi',
      'sal toosi': 'new',
    };
    expect(resolvePicks(plan, (key) => parseChoice(choices[key]))).toEqual([
      { player: { membershipId: 'you' }, matchId: 'm1', side: 'home' },
      { player: { membershipId: 'you' }, matchId: 'm2', side: 'away' },
      // Sal and Sal Toosi are one new player: the first pick for m1 wins.
      { player: { newName: 'Sal Toosi' }, matchId: 'm1', side: 'away' },
      { player: { newName: 'Sal Toosi' }, matchId: 'm2', side: 'draw' },
    ]);
  });

  it('leaves out skipped names, chains of "same as" and anything unknown', () => {
    const choices: Record<string, unknown> = {
      robin: 'skip',
      sal: 'same:sal toosi',
      'sal toosi': 'same:sal',
    };
    expect(resolvePicks(plan, (key) => parseChoice(choices[key]))).toEqual([]);
    expect(parseChoice(42)).toEqual({ kind: 'skip' });
    expect(parseChoice('anything')).toEqual({ kind: 'skip' });
  });
});
