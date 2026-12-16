import { describe, expect, it } from 'vitest';

import { findTeam, nameKey, planImport } from './plan.ts';

import type { Screenshot } from './screenshot.ts';

// Team names as football-data.org gives them.
const teams = [
  { id: 'ars', name: 'Arsenal FC', shortName: 'Arsenal', code: 'ARS' },
  { id: 'che', name: 'Chelsea FC', shortName: 'Chelsea', code: 'CHE' },
  { id: 'tot', name: 'Tottenham Hotspur FC', shortName: 'Tottenham', code: 'TOT' },
  { id: 'mun', name: 'Manchester United FC', shortName: 'Man United', code: 'MUN' },
  { id: 'mci', name: 'Manchester City FC', shortName: 'Man City', code: 'MCI' },
  { id: 'nfo', name: 'Nottingham Forest FC', shortName: "Nott'm Forest", code: 'NOT' },
  { id: 'bha', name: 'Brighton & Hove Albion FC', shortName: 'Brighton Hove', code: 'BHA' },
  { id: 'whu', name: 'West Ham United FC', shortName: 'West Ham', code: 'WHU' },
];

describe('findTeam', () => {
  it.each([
    ['Arsenal', 'ars'],
    ['Spurs', 'tot'],
    ['Man Utd', 'mun'],
    ['Man United', 'mun'],
    ['man city', 'mci'],
    ['Forest', 'nfo'],
    ["Nott'm Forest", 'nfo'],
    ['Brighton', 'bha'],
    ['West Ham', 'whu'],
    ['MUN', 'mun'],
  ])('reads %s', (written, id) => {
    expect(findTeam(written, teams)).toBe(id);
  });

  it('gives up when more than one team or none fits', () => {
    expect(findTeam('Manchester', teams)).toBeNull();
    expect(findTeam('United', teams)).toBeNull();
    expect(findTeam('Leeds', teams)).toBeNull();
    expect(findTeam('', teams)).toBeNull();
  });
});

// Our results: Arsenal and Man United won, City drew with Forest, and m3 and m5 aren't played.
const matches = [
  { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che', winner: 'home' },
  { id: 'm2', roundNumber: 1, homeTeamId: 'tot', awayTeamId: 'mun', winner: 'away' },
  { id: 'm3', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars', winner: null },
  { id: 'm4', roundNumber: 2, homeTeamId: 'mci', awayTeamId: 'nfo', winner: 'draw' },
  { id: 'm5', roundNumber: 3, homeTeamId: 'whu', awayTeamId: 'bha', winner: null },
] as const;

const table = (rows: [string, number][]): Screenshot => ({
  kind: 'standings',
  matches: [],
  has_result_colours: false,
  picks: [],
  standings: rows.map(([name, points], index) => ({
    rank: index + 1,
    name,
    won: null,
    lost: null,
    points,
  })),
  doubts: [],
});

const grid = (
  columns: [string, string][],
  rows: [string, Screenshot['picks'][number]['cells'][number]['pick'][]][],
): Screenshot => ({
  kind: 'picks_grid',
  matches: columns.map(([home, away]) => ({ home, away })),
  has_result_colours: false,
  picks: rows.map(([name, cells]) => ({
    name,
    cells: cells.map((pick) => ({ pick, highlighted: false })),
  })),
  standings: [],
  doubts: [],
});

describe('planImport', () => {
  const players = [
    { membershipId: 'you', name: 'Robin Park' },
    { membershipId: 'sam', name: 'Sam' },
  ];
  const base = {
    teams,
    matches,
    players,
    firstRound: 3,
    scoring: { pointsPerCorrectPick: 3, missedPickPoints: 1 },
  };

  it('adds up correct picks from our results, and suggests who each name is', () => {
    const plan = planImport({
      ...base,
      readings: [
        {
          id: 'a',
          screenshot: grid(
            [
              ['Arsenal', 'Chelsea'],
              ['Spurs', 'Man Utd'],
            ],
            [
              ['Robin', ['Home', 'Away']],
              ['sam ', ['Draw', 'blank']],
              ['Kim', ['unreadable', 'Home']],
            ],
          ),
        },
      ],
    });

    expect(plan.source).toBe('picks');
    expect(plan.rounds).toEqual([
      { number: 1, found: 2, columns: 2, notFound: [], screenshots: 1 },
    ]);
    // Robin: two right (6). Sam: one wrong, one missed (1). Kim: one unreadable (1), one wrong.
    expect(plan.names).toEqual([
      { key: 'kim', written: 'Kim', suggestion: null, points: 1, correct: 0 },
      { key: 'robin', written: 'Robin', suggestion: 'you', points: 6, correct: 2 },
      { key: 'sam', written: 'sam', suggestion: 'sam', points: 1, correct: 0 },
    ]);
    expect(plan.unreadable).toBe(1);
  });

  it('never takes results from the green cells', () => {
    const marked = grid([['Arsenal', 'Chelsea']], [['Sam', ['Away']]]);
    const plan = planImport({
      ...base,
      readings: [
        {
          id: 'a',
          screenshot: {
            ...marked,
            has_result_colours: true,
            picks: marked.picks.map((row) => ({
              ...row,
              cells: row.cells.map((cell) => ({ ...cell, highlighted: true })),
            })),
          },
        },
      ],
    });
    expect(plan.names[0]).toMatchObject({ points: 0, correct: 0 });
  });

  it('counts no points for a match with no result yet', () => {
    const plan = planImport({
      ...base,
      readings: [
        {
          id: 'a',
          screenshot: grid(
            [
              ['Chelsea', 'Arsenal'],
              ['Man City', 'Forest'],
            ],
            [['Sam', ['Away', 'Draw']]],
          ),
        },
      ],
    });
    expect(plan.names[0]).toMatchObject({ points: 3, correct: 1 });
    expect(plan.noResult).toBe(1);
  });

  it('tells the return fixture apart by home and away, and lists columns it couldn’t find', () => {
    const plan = planImport({
      ...base,
      readings: [
        {
          id: 'a',
          screenshot: grid(
            [
              ['Chelsea', 'Arsenal'],
              ['Man City', 'Forest'],
              ['Leeds', 'Wolves'],
            ],
            [['Sam', ['Away', 'Home', 'Home']]],
          ),
        },
      ],
    });
    expect(plan.rounds).toEqual([
      { number: 2, found: 2, columns: 3, notFound: ['Leeds v Wolves'], screenshots: 1 },
    ]);
  });

  it('leaves out rounds the app counts itself', () => {
    const plan = planImport({
      ...base,
      readings: [{ id: 'a', screenshot: grid([['West Ham', 'Brighton']], [['Sam', ['Home']]]) }],
    });
    expect(plan.rounds[0]).toMatchObject({ number: 3, skipped: 'counted-in-app' });
    expect(plan.names).toEqual([]);
    expect(plan.source).toBe('none');
  });

  it('lets a later screenshot of the same round win, and skips unplaceable grids', () => {
    const first = grid(
      [['Arsenal', 'Chelsea']],
      [
        ['Sam', ['Away']],
        ['Robin', ['Home']],
      ],
    );
    const second = grid(
      [['Arsenal', 'Chelsea']],
      [
        ['Sam', ['Home']],
        ['Robin', ['blank']],
      ],
    );
    const plan = planImport({
      ...base,
      readings: [
        { id: 'a', screenshot: first },
        { id: 'x', screenshot: grid([['Leeds', 'Wolves']], [['Sam', ['Home']]]) },
        { id: 'b', screenshot: second },
        { id: 'z', screenshot: null },
      ],
    });
    expect(plan.rounds[0]?.screenshots).toBe(2);
    expect(plan.unplaced).toBe(1);
    expect(plan.names.map(({ key, points }) => [key, points])).toEqual([
      ['robin', 1],
      ['sam', 3],
    ]);
  });

  it('takes points from a table over picks grids, a later table winning for its names', () => {
    const plan = planImport({
      ...base,
      readings: [
        {
          id: 'a',
          screenshot: table([
            ['Sam', 30],
            ['Robin', 28],
          ]),
        },
        { id: 'g', screenshot: grid([['Arsenal', 'Chelsea']], [['Kim', ['Home']]]) },
        // The bottom of the table, and a newer number for Robin.
        {
          id: 'b',
          screenshot: table([
            ['robin', 31],
            ['Lee', 12],
          ]),
        },
      ],
    });
    expect(plan.source).toBe('table');
    expect(plan.gridsSetAside).toBe(1);
    expect(plan.names).toEqual([
      { key: 'lee', written: 'Lee', suggestion: null, points: 12, correct: null },
      { key: 'robin', written: 'Robin', suggestion: 'you', points: 31, correct: null },
      { key: 'sam', written: 'Sam', suggestion: 'sam', points: 30, correct: null },
    ]);
  });

  it('suggests a member for one name only', () => {
    const plan = planImport({
      ...base,
      players: [{ membershipId: 'sal', name: 'Sal Toosi' }],
      readings: [
        {
          id: 'a',
          screenshot: table([
            ['Sal Toosi', 9],
            ['Sal', 4],
          ]),
        },
      ],
    });
    expect(plan.names.map(({ key, suggestion }) => [key, suggestion])).toEqual([
      ['sal', null],
      ['sal toosi', 'sal'],
    ]);
    const neither = planImport({
      ...base,
      players: [{ membershipId: 'sal', name: 'Sal Toosi' }],
      readings: [
        {
          id: 'a',
          screenshot: table([
            ['Sal T', 9],
            ['Sal', 4],
          ]),
        },
      ],
    });
    expect(neither.names.every((name) => name.suggestion === null)).toBe(true);
  });

  it('compares names without case, accents or extra spaces', () => {
    expect(nameKey('  Zoë  O’Neil ')).toBe('zoe oneil');
  });
});
