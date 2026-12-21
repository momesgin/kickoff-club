import { describe, expect, it } from 'vitest';

import {
  formRounds,
  seasonSoFar,
  seasonTable,
  startingPointsRows,
  startingTable,
  updatedAgo,
} from './view.ts';

import type { RoundSummary } from '../results/view.ts';
import type { ScoredRoundInput, TableRowInput } from './view.ts';

const at = (iso: string) => new Date(iso);

const summary = (number: number, state: RoundSummary['state']): RoundSummary => ({
  id: `r${String(number)}`,
  number,
  state,
  deadline: at('2026-12-01T12:00:00Z'),
});

const scored = (number: number): ScoredRoundInput => ({
  roundId: `r${String(number)}`,
  roundNumber: number,
  updatedAt: at(`2026-12-0${String(number)}T18:00:00Z`),
});

const row = (
  membershipId: string,
  name: string | null,
  roundPoints: number,
  totalPoints: number,
  rank: number,
  tiedWith = 1,
): TableRowInput => ({
  membershipId,
  name,
  placeholderName: name === null ? 'Imported' : null,
  roundPoints,
  totalPoints,
  rank,
  tiedWith,
  leaderPoints: 5,
});

const past = (round: number, membershipId: string, roundPoints: number, rank: number) => ({
  roundId: `r${String(round)}`,
  membershipId,
  roundPoints,
  rank,
});

// Ana leads after round 1; Ben catches her in round 2; Cai joined in round 2.
const history = [
  past(1, 'a', 4, 1),
  past(1, 'b', 2, 2),
  past(2, 'a', 1, 1),
  past(2, 'b', 3, 1),
  past(2, 'c', 3, 3),
];
const latestRows = [
  row('a', 'Ana', 1, 5, 1, 2),
  row('b', 'Ben', 3, 5, 1, 2),
  row('c', null, 3, 3, 3),
];

describe('seasonTable', () => {
  it('gives a score league’s rows their exact scores and other right results (#469)', () => {
    const [first] = latestRows;
    if (!first) throw new Error('rows');
    const table = seasonTable({
      scored: [scored(1), scored(2)],
      rows: [{ ...first, seasonExact: 3, seasonCorrect: 8 }],
      history,
      rounds: [summary(1, 'final'), summary(2, 'final')],
      you: 'b',
    });

    expect(table.rows[0]).toMatchObject({ exact: 3, results: 5 });
  });

  it('shows the table after the latest round with movement, form and gap', () => {
    const table = seasonTable({
      scored: [scored(1), scored(2)],
      rows: latestRows,
      history,
      rounds: [summary(1, 'final'), summary(2, 'live'), summary(3, 'sealed')],
      you: 'b',
    });

    expect(table.latest).toEqual({ number: 2, live: true, updatedAt: at('2026-12-02T18:00:00Z') });
    expect(table.aroundYou).toEqual([]);
    expect(table.rows).toEqual([
      {
        id: 'a',
        name: 'Ana',
        rank: 1,
        tied: true,
        change: 0,
        form: [4, 1],
        points: 5,
        roundPoints: 1,
        gap: 0,
        you: false,
      },
      {
        id: 'b',
        name: 'Ben',
        rank: 1,
        tied: true,
        change: 1,
        form: [2, 3],
        points: 5,
        roundPoints: 3,
        gap: 0,
        you: true,
      },
      {
        id: 'c',
        name: 'Imported',
        rank: 3,
        tied: false,
        change: 0,
        form: [null, 3],
        points: 3,
        roundPoints: 3,
        gap: 2,
        you: false,
      },
    ]);
  });

  it('shows the rows around you when you are on another page (#449)', () => {
    const table = seasonTable({
      scored: [scored(1), scored(2)],
      rows: latestRows.slice(0, 1),
      aroundYou: latestRows.slice(1),
      history,
      rounds: [],
      you: 'c',
    });
    expect(table.rows.map((entry) => entry.id)).toEqual(['a']);
    expect(table.aroundYou.map((entry) => [entry.id, entry.you])).toEqual([
      ['b', false],
      ['c', true],
    ]);
  });

  it('has no movement after the first round, and nothing before it', () => {
    const table = seasonTable({
      scored: [scored(1)],
      rows: [row('a', 'Ana', 4, 4, 1)],
      history: history.slice(0, 2),
      rounds: [summary(1, 'final')],
      you: 'a',
    });
    expect(table.latest?.live).toBe(false);
    expect(table.rows[0]).not.toHaveProperty('change');
    expect(seasonTable({ scored: [], rows: [], history: [], rounds: [], you: 'a' })).toEqual({
      rows: [],
      aroundYou: [],
    });
  });

  it('keeps only the last five rounds of form', () => {
    const seven = Array.from({ length: 7 }, (_, i) => scored(i + 1));
    expect(formRounds(seven)).toEqual(['r3', 'r4', 'r5', 'r6', 'r7']);
    const table = seasonTable({
      scored: seven,
      rows: [row('a', 'Ana', 6, 21, 1)],
      history: Array.from({ length: 7 }, (_, i) => past(i + 1, 'a', i, 1)),
      rounds: [],
      you: 'a',
    });
    expect(table.rows[0]?.form).toEqual([2, 3, 4, 5, 6]);
  });
});

describe('updatedAgo', () => {
  const now = at('2026-12-10T12:00:00Z');
  it('says how long ago, briefly', () => {
    expect(updatedAgo(at('2026-12-10T11:59:30Z'), now)).toBe('just now');
    expect(updatedAgo(at('2026-12-10T11:56:00Z'), now)).toBe('4 min ago');
    expect(updatedAgo(at('2026-12-10T09:00:00Z'), now)).toBe('3 hr ago');
    expect(updatedAgo(at('2026-12-08T09:00:00Z'), now)).toBe('2 days ago');
  });
});

describe('seasonSoFar', () => {
  const rounds = [
    summary(1, 'final'),
    summary(2, 'final'),
    summary(3, 'sealed'),
    summary(4, 'sealed'),
  ];
  const matchesPlayed = new Map([
    ['r1', 5],
    ['r2', 5],
  ]);

  const best = { name: 'Ana', placeholderName: null, correct: 4, roundNumber: 1 };
  const mine = [
    { roundId: 'r1', roundPoints: 2, correct: 2 },
    { roundId: 'r2', roundPoints: 3, correct: 3 },
  ];

  it('sums up the season for the viewer', () => {
    const season = seasonSoFar({
      scoredRounds: 2,
      best,
      mine,
      rounds,
      matchesPlayed,
      roundLabel: 'Matchweek',
    });
    expect(season.facts).toEqual([
      { label: 'Rounds played', value: '2 of 4' },
      { label: 'Most correct in a round', value: '4 · Ana, Matchweek 1' },
      { label: 'Your best round', value: '3 of 5' },
      { label: 'Average per round', value: '2.5' },
    ]);
    expect(season.toGo).toBe(2);
  });

  it('leaves out the viewer’s lines when they have no row', () => {
    const season = seasonSoFar({
      scoredRounds: 2,
      best,
      mine: [],
      rounds,
      matchesPlayed,
      roundLabel: 'Round',
    });
    expect(season.facts.map((fact) => fact.label)).toEqual([
      'Rounds played',
      'Most correct in a round',
    ]);
  });

  it('only counts rounds before the season starts', () => {
    expect(
      seasonSoFar({
        scoredRounds: 0,
        best: undefined,
        mine: [],
        rounds,
        matchesPlayed,
        roundLabel: 'Round',
      }),
    ).toEqual({ facts: [{ label: 'Rounds played', value: '0 of 4' }], toGo: 4 });
  });
});

describe('startingPointsRows', () => {
  it('lists players who brought points, most first, and marks you', () => {
    expect(
      startingPointsRows(
        [
          { membershipId: 'a', displayName: 'Ali', startingPoints: 31 },
          { membershipId: 'b', displayName: 'Bea', startingPoints: 0 },
          { membershipId: 'c', displayName: 'Cy', startingPoints: 40 },
          { membershipId: 'd', displayName: null, startingPoints: 31 },
        ],
        'c',
      ),
    ).toEqual([
      { id: 'c', name: 'Cy', points: 40, you: true },
      { id: 'd', name: 'A player', points: 31, you: false },
      { id: 'a', name: 'Ali', points: 31, you: false },
    ]);
  });
});

describe('startingTable', () => {
  it('ranks every player by starting points, ties sharing the place, and marks you', () => {
    expect(
      startingTable(
        [
          { membershipId: 'a', displayName: 'Ali A', startingPoints: 80 },
          { membershipId: 'b', displayName: 'Kaveh', startingPoints: 93 },
          { membershipId: 'c', displayName: 'Majid', startingPoints: 80 },
          { membershipId: 'd', displayName: 'Mo', startingPoints: 94 },
          { membershipId: 'e', displayName: null, startingPoints: 0 },
        ],
        'd',
      ),
    ).toEqual([
      { id: 'd', name: 'Mo', rank: 1, tied: false, form: [], points: 94, gap: 0, you: true },
      { id: 'b', name: 'Kaveh', rank: 2, tied: false, form: [], points: 93, gap: 1, you: false },
      { id: 'a', name: 'Ali A', rank: 3, tied: true, form: [], points: 80, gap: 14, you: false },
      { id: 'c', name: 'Majid', rank: 3, tied: true, form: [], points: 80, gap: 14, you: false },
      { id: 'e', name: 'A player', rank: 5, tied: false, form: [], points: 0, gap: 94, you: false },
    ]);
  });

  it('is empty when nobody has starting points', () => {
    expect(
      startingTable([{ membershipId: 'a', displayName: 'Ali', startingPoints: 0 }], 'a'),
    ).toEqual([]);
  });
});
