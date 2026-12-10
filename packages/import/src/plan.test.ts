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

const matches = [
  { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che' },
  { id: 'm2', roundNumber: 1, homeTeamId: 'tot', awayTeamId: 'mun' },
  { id: 'm3', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars' },
  { id: 'm4', roundNumber: 2, homeTeamId: 'mci', awayTeamId: 'nfo' },
  { id: 'm5', roundNumber: 3, homeTeamId: 'whu', awayTeamId: 'bha' },
];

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

  it('places grids by their fixtures and suggests who each name is', () => {
    const plan = planImport({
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
      teams,
      matches,
      players,
      importable: new Set([1, 2]),
    });

    expect(plan.rounds).toEqual([
      { number: 1, found: 2, columns: 2, notFound: [], screenshots: 1 },
    ]);
    expect(plan.names).toEqual([
      { key: 'kim', written: 'Kim', suggestion: null, picks: 1 },
      { key: 'robin', written: 'Robin', suggestion: 'you', picks: 2 },
      { key: 'sam', written: 'sam', suggestion: 'sam', picks: 1 },
    ]);
    expect(plan.picks).toEqual([
      { name: 'robin', matchId: 'm1', side: 'home' },
      { name: 'robin', matchId: 'm2', side: 'away' },
      { name: 'sam', matchId: 'm1', side: 'draw' },
      { name: 'kim', matchId: 'm2', side: 'home' },
    ]);
    expect(plan.unreadable).toBe(1);
  });

  it('tells the return fixture apart by home and away, and lists columns it couldn’t find', () => {
    const plan = planImport({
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
      teams,
      matches,
      players,
      importable: new Set([1, 2]),
    });
    expect(plan.rounds).toEqual([
      { number: 2, found: 2, columns: 3, notFound: ['Leeds v Wolves'], screenshots: 1 },
    ]);
    expect(plan.picks.map((pick) => pick.matchId)).toEqual(['m3', 'm4']);
  });

  it('never plans picks for a round that may not take them', () => {
    const plan = planImport({
      readings: [{ id: 'a', screenshot: grid([['West Ham', 'Brighton']], [['Sam', ['Home']]]) }],
      teams,
      matches,
      players,
      importable: new Set([1, 2]),
    });
    expect(plan.rounds[0]).toMatchObject({ number: 3, skipped: 'not-locked' });
    expect(plan.picks).toEqual([]);
    expect(plan.names).toEqual([]);
  });

  it('lets a later screenshot of the same round win, and skips tables and unplaceable grids', () => {
    const first = grid(
      [['Arsenal', 'Chelsea']],
      [
        ['Sam', ['Home']],
        ['Robin', ['Away']],
      ],
    );
    const second = grid(
      [['Arsenal', 'Chelsea']],
      [
        ['Sam', ['Away']],
        ['Robin', ['blank']],
      ],
    );
    const plan = planImport({
      readings: [
        { id: 'a', screenshot: first },
        { id: 't', screenshot: { ...first, kind: 'standings' } },
        { id: 'x', screenshot: grid([['Leeds', 'Wolves']], [['Sam', ['Home']]]) },
        { id: 'b', screenshot: second },
        { id: 'z', screenshot: null },
      ],
      teams,
      matches,
      players,
      importable: new Set([1]),
    });
    expect(plan.rounds[0]?.screenshots).toBe(2);
    expect(plan.unplaced).toBe(1);
    expect(plan.picks).toEqual([{ name: 'sam', matchId: 'm1', side: 'away' }]);
  });

  it('compares names without case, accents or extra spaces', () => {
    expect(nameKey('  Zoë  O’Neil ')).toBe('zoe oneil');
  });
});
