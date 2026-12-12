import { describe, expect, it } from 'vitest';

import { csvToGrids, matchHeading, parseCsv } from './csv.ts';
import { planImport } from './plan.ts';

const teams = [
  { id: 'ars', name: 'Arsenal FC', shortName: 'Arsenal', code: 'ARS' },
  { id: 'che', name: 'Chelsea FC', shortName: 'Chelsea', code: 'CHE' },
  { id: 'tot', name: 'Tottenham Hotspur FC', shortName: 'Tottenham', code: 'TOT' },
  { id: 'mun', name: 'Manchester United FC', shortName: 'Man United', code: 'MUN' },
  { id: 'mci', name: 'Manchester City FC', shortName: 'Man City', code: 'MCI' },
  { id: 'nfo', name: 'Nottingham Forest FC', shortName: "Nott'm Forest", code: 'NOT' },
];

const matches = [
  { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che' },
  { id: 'm2', roundNumber: 1, homeTeamId: 'tot', awayTeamId: 'mun' },
  { id: 'm3', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars' },
  { id: 'm4', roundNumber: 2, homeTeamId: 'mci', awayTeamId: 'nfo' },
];

describe('parseCsv (#45)', () => {
  it('reads quoted cells, quotes inside quotes and both line endings', () => {
    expect(parseCsv('﻿Name,Note\r\n"Kim, Jr","said ""hi"""\nSal,\n\n')).toEqual([
      ['Name', 'Note'],
      ['Kim, Jr', 'said "hi"'],
      ['Sal', ''],
    ]);
  });

  it('reads a sheet saved with semicolons or tabs', () => {
    expect(parseCsv('Name;Arsenal v Chelsea\nKim;Home')).toEqual([
      ['Name', 'Arsenal v Chelsea'],
      ['Kim', 'Home'],
    ]);
    expect(parseCsv('Name\tArsenal v Chelsea\nKim\tHome')[1]).toEqual(['Kim', 'Home']);
  });
});

describe('matchHeading', () => {
  it.each([
    ['Arsenal v Chelsea', { home: 'Arsenal', away: 'Chelsea' }],
    ['Arsenal vs. Chelsea', { home: 'Arsenal', away: 'Chelsea' }],
    ['Arsenal - Chelsea', { home: 'Arsenal', away: 'Chelsea' }],
    ['Week 1: Spurs v Man Utd', { home: 'Spurs', away: 'Man Utd' }],
    ['Your picks [Spurs vs Man Utd]', { home: 'Spurs', away: 'Man Utd' }],
    ['Name', null],
    ['Timestamp', null],
  ])('reads %s', (heading, expected) => {
    expect(matchHeading(heading)).toEqual(expected);
  });
});

describe('csvToGrids', () => {
  const season = { teams, matches };

  it('makes one picks grid per round, from a Google Forms export', () => {
    const rows = parseCsv(
      [
        'Timestamp,Your name,Arsenal v Chelsea,Spurs v Man Utd,Chelsea v Arsenal,Man City v Forest',
        '1/8/2026,Kim,Arsenal,Draw,Chelsea,Man City',
        '1/8/2026,Sal,Home,2,X,',
      ].join('\n'),
    );
    const result = csvToGrids(rows, season);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.grids).toHaveLength(2);
    expect(result.grids[0]?.matches).toEqual([
      { home: 'Arsenal', away: 'Chelsea' },
      { home: 'Spurs', away: 'Man Utd' },
    ]);
    expect(result.grids[0]?.picks.map((row) => row.cells.map((cell) => cell.pick))).toEqual([
      ['Home', 'Draw'],
      ['Home', 'Away'],
    ]);
    expect(result.grids[1]?.picks.map((row) => row.cells.map((cell) => cell.pick))).toEqual([
      ['Home', 'Home'],
      ['Draw', 'blank'],
    ]);

    // The grids go through the same plan as screenshots.
    const plan = planImport({
      readings: result.grids.map((screenshot, index) => ({ id: String(index), screenshot })),
      teams,
      matches,
      players: [],
      importable: new Set([1, 2]),
    });
    expect(plan.rounds.map((round) => round.number)).toEqual([1, 2]);
    expect(plan.picks).toHaveLength(7);
  });

  it('keeps a player’s last row and says what it couldn’t read', () => {
    const rows = parseCsv('Name,Arsenal v Chelsea\nKim,Home\nkim,maybe');
    const result = csvToGrids(rows, season);
    if (!result.ok) throw new Error(result.error);
    expect(result.grids[0]?.picks).toEqual([
      { name: 'kim', cells: [{ pick: 'unreadable', highlighted: false }] },
    ]);
    expect(result.grids[0]?.doubts).toEqual([
      'kim has more than one row. The last one is used.',
      'kim: “maybe” for Arsenal v Chelsea is not Home, Draw or Away.',
    ]);
  });

  it('keeps a column that matches no fixture with the one before it', () => {
    const rows = parseCsv('Name,Arsenal v Chelsea,Leeds v Burnley\nKim,Home,Away');
    const result = csvToGrids(rows, season);
    if (!result.ok) throw new Error(result.error);
    expect(result.grids).toHaveLength(1);
    expect(result.grids[0]?.matches).toHaveLength(2);
  });

  it.each([
    ['Name,Arsenal v Chelsea', 'no rows of picks'],
    ['Email,Arsenal v Chelsea\na@b.c,Home', 'Add a column headed “Name”'],
    ['Name,Score\nKim,3', 'No column is headed with a match'],
  ])('explains a file it can’t use: %s', (text, error) => {
    const result = csvToGrids(parseCsv(text), season);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(error);
  });
});
