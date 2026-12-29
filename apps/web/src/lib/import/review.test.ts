// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseChoice, resolvePlayers, reviewView } from './review.ts';

import type { ImportPlan } from '@kickoff/import';

const plan: ImportPlan = {
  source: 'picks',
  rounds: [
    { number: 1, found: 2, columns: 2, notFound: [], screenshots: 1 },
    { number: 2, found: 1, columns: 2, notFound: ['Leeds v Wolves'], screenshots: 2 },
    { number: 3, found: 2, columns: 2, notFound: [], screenshots: 1, skipped: 'counted-in-app' },
  ],
  unplaced: 1,
  gridsSetAside: 0,
  unreadable: 2,
  noResult: 1,
  names: [
    { key: 'robin', written: 'Robin', suggestion: 'you', points: 9, correct: 3 },
    { key: 'sal', written: 'Sal', suggestion: null, points: 4, correct: 1 },
    { key: 'sal toosi', written: 'Sal Toosi', suggestion: null, points: 6, correct: 2 },
  ],
};
const players = [
  { membershipId: 'you', name: 'Robin Park' },
  { membershipId: 'kim', name: 'Kim' },
];

describe('reviewView', () => {
  const view = reviewView(plan, players, 'Matchweek');

  it('lists the picks grids’ rounds and the problems in plain words', () => {
    expect(view.rounds.map((round) => [round.label, round.hint])).toEqual([
      ['Matchweek 1', '2 of 2 matches found'],
      [
        'Matchweek 2',
        '1 of 2 matches found · not found: Leeds v Wolves · 2 picks grids, the last one used',
      ],
      ['Matchweek 3', 'Not used: the app counts this matchweek itself'],
    ]);
    expect(view.notes).toEqual([
      '1 picks grid matched no fixtures this season, so it’s left out.',
      '2 picks couldn’t be read and count as missed.',
      '1 pick is for matches with no result yet, so they add nothing.',
    ]);
    expect(view.save).toBe('Save starting points for 3 players');
  });

  it('gives each name a player and starting points to check', () => {
    const [robin, sal] = view.names;
    expect(robin).toMatchObject({
      chosen: 'member:you',
      points: 9,
      detail: '3 correct picks',
      field: 'name:robin',
      pointsField: 'points:robin',
    });
    expect(sal?.chosen).toBe('new');
    expect(sal?.detail).toBe('1 correct pick');
    expect(sal?.options.map((option) => option.label)).toEqual([
      'Kim',
      'Robin Park',
      'New player, not on the app yet: Sal',
      'Leave out',
    ]);
  });

  it('shows no rounds when a table gives the points, and says the grids aren’t used', () => {
    const table = reviewView(
      {
        ...plan,
        source: 'table',
        gridsSetAside: 2,
        names: [{ key: 'kim', written: 'Kim', suggestion: 'kim', points: 40, correct: null }],
      },
      players,
      'Round',
    );
    expect(table.rounds).toEqual([]);
    expect(table.notes).toEqual(['The points come from the table, so 2 picks grids aren’t used.']);
    expect(table.names[0]?.detail).toBe('From the table');
    expect(table.save).toBe('Save starting points for 1 player');
  });

  it('saves a table as totals once a home/away league has started, and no picks grids (#671)', () => {
    const table: ImportPlan = {
      ...plan,
      source: 'table',
      names: [{ key: 'kim', written: 'Kim', suggestion: 'kim', points: 40, correct: null }],
    };
    expect(reviewView(table, players, 'Matchweek', 'totals').save).toBe('Save totals for 1 player');
    expect(reviewView(plan, players, 'Matchweek', 'totals').save).toBeNull();
    expect(reviewView(table, players, 'Matchweek', 'locked').save).toBeNull();
  });

  it('has nothing to save without names', () => {
    expect(reviewView({ ...plan, names: [] }, players, 'Round').save).toBeNull();
  });
});

describe('resolvePlayers', () => {
  const points: Record<string, string> = { robin: '9', sal: '4', 'sal toosi': '12' };

  it('maps names to members and new players with the points typed', () => {
    const choices: Record<string, string> = {
      robin: 'member:you',
      sal: 'skip',
      'sal toosi': 'new',
    };
    expect(
      resolvePlayers(
        plan,
        players,
        (key) => parseChoice(choices[key]),
        (key) => points[key] ?? null,
      ),
    ).toEqual({
      ok: true,
      players: [
        { player: { membershipId: 'you' }, points: 9 },
        { player: { newName: 'Sal Toosi' }, points: 12 },
      ],
    });
  });

  it('refuses two names for one member, and points that aren’t a whole number', () => {
    expect(
      resolvePlayers(
        plan,
        players,
        (key) => parseChoice(key === 'robin' ? 'skip' : 'member:kim'),
        (key) => points[key] ?? null,
      ),
    ).toEqual({
      ok: false,
      error:
        'Sal and Sal Toosi both go to Kim. Pick another player for one of them, or leave one out.',
    });
    expect(
      resolvePlayers(
        plan,
        players,
        () => parseChoice('new'),
        () => '2.5',
      ),
    ).toEqual({ ok: false, error: 'Robin: Enter a whole number, 0 or more.' });
  });

  it('leaves out anything unknown', () => {
    expect(parseChoice(42)).toEqual({ kind: 'skip' });
    expect(parseChoice('same:sal')).toEqual({ kind: 'skip' });
    expect(parseChoice('anything')).toEqual({ kind: 'skip' });
  });
});
