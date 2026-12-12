// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseChoice, resolvePicks, reviewView, tableNotes } from './review.ts';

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

describe('tableNotes (#129)', () => {
  const check = { round: 14, compared: 9, differences: [], missing: [], unplaced: 0 };

  it('says nothing without a table', () => {
    expect(tableNotes(null, 'Matchweek')).toBeNull();
  });

  it('says when everyone matched', () => {
    expect(tableNotes(check, 'Matchweek')).toEqual({
      kind: 'info',
      title: 'Everyone’s wins match your Matchweek 14 table',
      lines: [],
    });
  });

  it('names each player who differs and where to look', () => {
    const notes = tableNotes(
      {
        ...check,
        differences: [
          { key: 'sal', written: 'Sal', round: 14, tableWins: 32, pickWins: 30, rounds: [3, 7] },
          { key: 'kim', written: 'Kim', round: 14, tableWins: 21, pickWins: 1, rounds: [9] },
        ],
      },
      'Matchweek',
    );
    expect(notes).toEqual({
      kind: 'warning',
      title: 'Some wins don’t match your Matchweek 14 table',
      lines: [
        'Sal: 30 wins from the picks, 32 in the table. Check Matchweeks 3 and 7.',
        'Kim: 1 win from the picks, 21 in the table. Check Matchweek 9.',
        'Everyone else matched the table exactly.',
      ],
    });
  });

  it('says which picks grids to add before a table can be checked', () => {
    expect(
      tableNotes(
        { round: null, compared: 0, differences: [], missing: [2, 5, 6], unplaced: 1 },
        'Round',
      ),
    ).toEqual({
      kind: 'info',
      title: 'The tables can’t be checked yet',
      lines: [
        'Add the picks grids for Rounds 2, 5 and 6 to check against your latest table.',
        '1 table didn’t fit any round, so it isn’t checked.',
      ],
    });
  });
});
