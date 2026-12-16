import { describe, expect, it } from 'vitest';

import { parseCsv, sheetToReadings, tidyCsv } from './csv.ts';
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
  { id: 'm1', roundNumber: 1, homeTeamId: 'ars', awayTeamId: 'che', winner: 'home' },
  { id: 'm2', roundNumber: 1, homeTeamId: 'tot', awayTeamId: 'mun', winner: 'away' },
  { id: 'm3', roundNumber: 2, homeTeamId: 'che', awayTeamId: 'ars', winner: 'away' },
  { id: 'm4', roundNumber: 2, homeTeamId: 'mci', awayTeamId: 'nfo', winner: 'home' },
] as const;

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

describe('tidyCsv', () => {
  it('leaves out empty columns and quotes cells that need it', () => {
    const rows = parseCsv('Timestamp,,Name,Note\n1/8,,"Kim, Jr","said ""hi"""\n1/8,,Sal,');
    expect(tidyCsv(rows)).toBe('Timestamp,Name,Note\n1/8,"Kim, Jr","said ""hi"""\n1/8,Sal,');
  });
});

describe('sheetToReadings', () => {
  const season = { teams, matches };

  it('makes one picks grid per round', () => {
    const result = sheetToReadings(
      {
        kind: 'picks',
        matches: [
          { home: 'Arsenal', away: 'Chelsea' },
          { home: 'Spurs', away: 'Man Utd' },
          { home: 'Chelsea', away: 'Arsenal' },
          { home: 'Man City', away: 'Forest' },
        ],
        players: [
          { name: 'Kim', picks: ['H', 'D', 'H', 'H'] },
          { name: 'Sal', picks: ['H', 'A', 'D', '-'] },
        ],
        standings: [],
        doubts: [],
      },
      season,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.readings).toHaveLength(2);
    expect(result.readings[0]?.matches).toEqual([
      { home: 'Arsenal', away: 'Chelsea' },
      { home: 'Spurs', away: 'Man Utd' },
    ]);
    expect(result.readings[0]?.picks.map((row) => row.cells.map((cell) => cell.pick))).toEqual([
      ['Home', 'Draw'],
      ['Home', 'Away'],
    ]);
    expect(result.readings[1]?.picks.map((row) => row.cells.map((cell) => cell.pick))).toEqual([
      ['Home', 'Home'],
      ['Draw', 'blank'],
    ]);

    // The grids go through the same plan as screenshots.
    const plan = planImport({
      readings: result.readings.map((screenshot, index) => ({ id: String(index), screenshot })),
      teams,
      matches,
      players: [],
      firstRound: 3,
      scoring: { pointsPerCorrectPick: 1, missedPickPoints: 0 },
    });
    expect(plan.rounds.map((round) => round.number)).toEqual([1, 2]);
    expect(plan.names.map(({ key, correct }) => [key, correct])).toEqual([
      ['kim', 2],
      ['sal', 2],
    ]);
  });

  it('keeps a player’s last row and passes on the reader’s doubts', () => {
    const result = sheetToReadings(
      {
        kind: 'picks',
        matches: [{ home: 'Arsenal', away: 'Chelsea' }],
        players: [
          { name: 'Kim', picks: ['H'] },
          { name: 'kim', picks: ['?'] },
        ],
        standings: [],
        doubts: ['kim wrote “maybe” for Arsenal v Chelsea.'],
      },
      season,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.readings[0]?.picks).toEqual([
      { name: 'kim', cells: [{ pick: 'unreadable', highlighted: false }] },
    ]);
    expect(result.readings[0]?.doubts).toEqual([
      'kim wrote “maybe” for Arsenal v Chelsea.',
      'kim has more than one row. The last one is used.',
    ]);
  });

  it('keeps a match that matches no fixture with the one before it', () => {
    const result = sheetToReadings(
      {
        kind: 'picks',
        matches: [
          { home: 'Arsenal', away: 'Chelsea' },
          { home: 'Leeds', away: 'Burnley' },
        ],
        players: [{ name: 'Kim', picks: ['H', 'A'] }],
        standings: [],
        doubts: [],
      },
      season,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.readings).toHaveLength(1);
    expect(result.readings[0]?.matches).toHaveLength(2);
  });

  it('makes one table from a standings file (#444)', () => {
    const result = sheetToReadings(
      {
        kind: 'standings',
        matches: [],
        players: [],
        standings: [
          { name: ' Kim ', points: 42 },
          { name: 'Sal', points: 38 },
        ],
        doubts: [],
      },
      season,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.readings).toHaveLength(1);
    expect(result.readings[0]?.kind).toBe('standings');
    expect(result.readings[0]?.standings).toEqual([
      { rank: null, name: 'Kim', won: null, lost: null, points: 42 },
      { rank: null, name: 'Sal', won: null, lost: null, points: 38 },
    ]);
  });

  it('turns away a file that isn’t a list of picks or a table', () => {
    const result = sheetToReadings(
      { kind: 'other', matches: [], players: [], standings: [], doubts: [] },
      season,
    );
    expect(result).toEqual({
      ok: false,
      error: 'This file doesn’t look like a list of picks or a table.',
    });
  });
});
