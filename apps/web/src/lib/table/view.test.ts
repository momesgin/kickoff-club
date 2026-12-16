import { describe, expect, it } from 'vitest';

import { seasonSoFar, seasonTable, startingPointsRows, updatedAgo } from './view.ts';

import type { RoundSummary } from '../results/view.ts';
import type { StandingInput } from './view.ts';

const at = (iso: string) => new Date(iso);

const row = (
  round: number,
  membershipId: string,
  name: string | null,
  roundPoints: number,
  totalPoints: number,
  rank: number,
): StandingInput => ({
  roundId: `r${String(round)}`,
  roundNumber: round,
  membershipId,
  name,
  placeholderName: name === null ? 'Imported' : null,
  roundPoints,
  correct: roundPoints,
  wrong: 5 - roundPoints,
  missed: 0,
  totalPoints,
  rank,
  updatedAt: at(`2026-12-0${String(round)}T18:00:00Z`),
});

const summary = (number: number, state: RoundSummary['state']): RoundSummary => ({
  id: `r${String(number)}`,
  number,
  state,
  deadline: at('2026-12-01T12:00:00Z'),
});

// Ana leads after round 1; Ben catches her in round 2; Cai joined in round 2.
const standings = [
  row(1, 'a', 'Ana', 4, 4, 1),
  row(1, 'b', 'Ben', 2, 2, 2),
  row(2, 'a', 'Ana', 1, 5, 1),
  row(2, 'b', 'Ben', 3, 5, 1),
  row(2, 'c', null, 3, 3, 3),
];

describe('seasonTable', () => {
  it('shows the table after the latest round with movement, form and gap', () => {
    const table = seasonTable({
      standings,
      rounds: [summary(1, 'final'), summary(2, 'live'), summary(3, 'sealed')],
      you: 'b',
    });

    expect(table.latest).toEqual({ number: 2, live: true, updatedAt: at('2026-12-02T18:00:00Z') });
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

  it('has no movement after the first round, and nothing before it', () => {
    const table = seasonTable({
      standings: standings.slice(0, 2),
      rounds: [summary(1, 'final')],
      you: 'a',
    });
    expect(table.latest?.live).toBe(false);
    expect(table.rows[0]).not.toHaveProperty('change');
    expect(seasonTable({ standings: [], rounds: [], you: 'a' })).toEqual({ rows: [] });
  });

  it('keeps only the last five rounds of form', () => {
    const many = Array.from({ length: 7 }, (_, i) => row(i + 1, 'a', 'Ana', i, i, 1));
    expect(seasonTable({ standings: many, rounds: [], you: 'a' }).rows[0]?.form).toEqual([
      2, 3, 4, 5, 6,
    ]);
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

  it('sums up the season for the viewer', () => {
    const season = seasonSoFar({
      standings,
      rounds,
      matchesPlayed,
      you: 'b',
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
    const season = seasonSoFar({ standings, rounds, matchesPlayed, you: 'x', roundLabel: 'Round' });
    expect(season.facts.map((fact) => fact.label)).toEqual([
      'Rounds played',
      'Most correct in a round',
    ]);
  });

  it('only counts rounds before the season starts', () => {
    expect(
      seasonSoFar({ standings: [], rounds, matchesPlayed, you: 'a', roundLabel: 'Round' }),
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
