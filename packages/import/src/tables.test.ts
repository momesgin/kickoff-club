import { describe, expect, it } from 'vitest';

import { checkTables } from './tables.ts';

import type { ImportPlan, PlannedPick } from './plan.ts';
import type { Screenshot } from './screenshot.ts';

// Round 1: m1 home win, m2 away win. Round 2: m3 draw, m4 home win. Round 3: m5 away win.
const matches = [
  { id: 'm1', roundNumber: 1, outcome: 'home' as const },
  { id: 'm2', roundNumber: 1, outcome: 'away' as const },
  { id: 'm3', roundNumber: 2, outcome: 'draw' as const },
  { id: 'm4', roundNumber: 2, outcome: 'home' as const },
  { id: 'm5', roundNumber: 3, outcome: 'away' as const },
];

const pick = (name: string, matchId: string, side: PlannedPick['side']): PlannedPick => ({
  name,
  matchId,
  side,
});

// Kim: 4 wins (2 in round 1, 1 in round 2, 1 in round 3).
// Sal: 2 wins (1 in round 1, 1 in round 2), and no pick for m4.
const picks = [
  pick('kim', 'm1', 'home'),
  pick('kim', 'm2', 'away'),
  pick('kim', 'm3', 'draw'),
  pick('kim', 'm4', 'away'),
  pick('kim', 'm5', 'away'),
  pick('sal toosi', 'm1', 'away'),
  pick('sal toosi', 'm2', 'away'),
  pick('sal toosi', 'm3', 'draw'),
  pick('sal toosi', 'm5', 'home'),
];

const plan = (gridRounds: readonly number[] = [1, 2, 3]): ImportPlan => ({
  rounds: gridRounds.map((number) => ({
    number,
    found: 2,
    columns: 2,
    notFound: [],
    screenshots: 1,
  })),
  unplaced: 0,
  names: [
    { key: 'kim', written: 'Kim', suggestion: null, picks: 5 },
    { key: 'sal toosi', written: 'Sal Toosi', suggestion: null, picks: 4 },
  ],
  picks: picks.filter((p) => {
    const round = matches.find((match) => match.id === p.matchId)?.roundNumber ?? 0;
    return gridRounds.includes(round);
  }),
  unreadable: 0,
});

const table = (rows: [string, number, number][]): { screenshot: Screenshot } => ({
  screenshot: {
    kind: 'standings',
    matches: [],
    has_result_colours: false,
    picks: [],
    standings: rows.map(([name, won, lost], index) => ({
      rank: index + 1,
      name,
      won,
      lost,
      points: won,
    })),
    doubts: [],
  },
});

describe('checkTables (#129)', () => {
  it('has nothing to say without a table', () => {
    expect(checkTables({ readings: [], plan: plan(), matches, firstRound: 1 })).toBeNull();
  });

  it('finds the table’s round by its W+L and agrees when every player matches', () => {
    const check = checkTables({
      readings: [
        table([
          ['Kim', 4, 1],
          ['SAL TOOSI', 2, 3],
        ]),
      ],
      plan: plan(),
      matches,
      firstRound: 1,
    });
    expect(check).toEqual({ round: 3, compared: 2, differences: [], missing: [], unplaced: 0 });
  });

  it('flags a player whose wins differ, and points at the round with a pick missing', () => {
    const check = checkTables({
      readings: [
        table([
          ['Kim', 4, 1],
          ['Sal Toosi', 3, 2],
        ]),
      ],
      plan: plan(),
      matches,
      firstRound: 1,
    });
    expect(check?.differences).toEqual([
      { key: 'sal toosi', written: 'Sal Toosi', round: 3, tableWins: 3, pickWins: 2, rounds: [2] },
    ]);
  });

  it('narrows the difference down to the rounds after the last table that agreed', () => {
    const check = checkTables({
      readings: [
        table([['Kim', 2, 0]]),
        table([
          ['Kim', 5, 0],
          ['Sal Toosi', 2, 3],
        ]),
      ],
      plan: plan(),
      matches,
      firstRound: 1,
    });
    expect(check?.round).toBe(3);
    expect(check?.differences).toEqual([
      { key: 'kim', written: 'Kim', round: 3, tableWins: 5, pickWins: 4, rounds: [2, 3] },
    ]);
  });

  it('can’t compare a table while a round before it has no picks grid', () => {
    const check = checkTables({
      readings: [table([['Kim', 4, 1]])],
      plan: plan([1, 3]),
      matches,
      firstRound: 1,
    });
    expect(check).toEqual({ round: null, compared: 0, differences: [], missing: [2], unplaced: 0 });
  });

  it('still compares an earlier table that has all its grids, and says what the latest needs', () => {
    const check = checkTables({
      readings: [table([['Kim', 2, 0]]), table([['Kim', 4, 1]])],
      plan: plan([1, 3]),
      matches,
      firstRound: 1,
    });
    expect(check).toEqual({ round: 1, compared: 1, differences: [], missing: [2], unplaced: 0 });
  });

  it('counts a table from the pool’s first round, and skips games not finished yet', () => {
    const check = checkTables({
      // From round 2 there are 2 finished games: m5 isn't finished, so round 3 has none.
      readings: [table([['Kim', 1, 1]])],
      plan: plan(),
      matches: matches.map((match) => (match.id === 'm5' ? { ...match, outcome: null } : match)),
      firstRound: 2,
    });
    expect(check).toEqual({ round: 2, compared: 1, differences: [], missing: [], unplaced: 0 });
  });

  it('leaves out names that aren’t in the picks grids and tables with no matching round', () => {
    const check = checkTables({
      readings: [
        table([
          ['Kim', 4, 1],
          ['Someone new', 1, 4],
        ]),
        table([['Kim', 6, 1]]),
      ],
      plan: plan(),
      matches,
      firstRound: 1,
    });
    expect(check).toEqual({ round: 3, compared: 1, differences: [], missing: [], unplaced: 1 });
  });
});
