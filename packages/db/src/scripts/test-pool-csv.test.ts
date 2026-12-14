import { describe, expect, it } from 'vitest';

import { testPoolCsvFiles } from './test-pool-csv.ts';

import type { TestPoolPicks } from '../queries/test-pool.ts';

const team = (name: string, code: string) => ({ name, code });
const data: TestPoolPicks = {
  rounds: [
    { number: 1, matches: [{ id: 'm0', home: team('Leeds', 'LEE'), away: team('Fulham', 'FUL') }] },
    {
      number: 2,
      matches: [
        { id: 'm1', home: team('Arsenal', 'ARS'), away: team('Everton', 'EVE') },
        { id: 'm2', home: team('Spurs', 'TOT'), away: team('Chelsea', 'CHE') },
      ],
    },
    {
      number: 3,
      matches: [{ id: 'm3', home: team('Wolves', 'WOL'), away: team('Brighton', 'BHA') }],
    },
  ],
  players: [
    {
      name: 'Ali',
      picks: new Map([
        ['m1', 'home'],
        ['m2', 'draw'],
        ['m3', 'away'],
      ]),
    },
    { name: 'Kam', picks: new Map([['m3', 'home']]) },
    { name: 'Jo', picks: new Map() },
  ],
};

describe('testPoolCsvFiles', () => {
  const files = testPoolCsvFiles(data);
  const file = (name: string) => files.find((each) => each.name === name);

  it('writes the last two weeks as a row per player', () => {
    expect(file('row-per-player')?.csv).toBe(
      [
        'Name,Arsenal v Everton,Spurs v Chelsea,Wolves v Brighton',
        'Ali,Home,Draw,Away',
        'Kam,,,Home',
        'Jo,,,',
        '',
      ].join('\n'),
    );
    expect(file('row-per-player')?.expected).toEqual({
      kind: 'picks',
      matches: [
        { home: 'Arsenal', away: 'Everton' },
        { home: 'Spurs', away: 'Chelsea' },
        { home: 'Wolves', away: 'Brighton' },
      ],
      players: [
        { name: 'Ali', picks: ['H', 'D', 'A'] },
        { name: 'Kam', picks: ['-', '-', 'H'] },
        { name: 'Jo', picks: ['-', '-', '-'] },
      ],
      doubts: [],
    });
  });

  it('leaves missed picks out of a row per pick, and players with none', () => {
    expect(file('row-per-pick')?.csv).toBe(
      [
        'week,player,match,pick',
        '2,Ali,Arsenal - Everton,Arsenal',
        '2,Ali,Spurs - Chelsea,Draw',
        '3,Ali,Wolves - Brighton,Brighton',
        '3,Kam,Wolves - Brighton,Wolves',
        '',
      ].join('\n'),
    );
    expect(file('row-per-pick')?.expected.players.map((player) => player.name)).toEqual([
      'Ali',
      'Kam',
    ]);
  });

  it('puts players across the top with 1, X and 2', () => {
    expect(file('players-across')?.csv).toBe(
      ['Match,Ali,Kam,Jo', 'ARS-EVE,1,,', 'TOT-CHE,X,,', 'WOL-BHA,2,1,', ''].join('\n'),
    );
    expect(file('players-across')?.expected.matches[0]).toEqual({ home: 'ARS', away: 'EVE' });
  });

  it('writes nothing before any week is played', () => {
    expect(testPoolCsvFiles({ rounds: [], players: data.players })).toEqual([]);
  });
});
