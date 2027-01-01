import { describe, expect, it } from 'vitest';

import { tablePicksView } from './picks.ts';

import type { TablePicksInput } from './picks.ts';

const team = (shortName: string, code: string, mainColour: string) => ({
  shortName,
  code,
  mainColour,
  backupColour: '#FFFFFF',
});
const liv = team('Liverpool', 'LIV', '#C8102E');
const bre = team('Brentford', 'BRE', '#E30613');
const ars = team('Arsenal', 'ARS', '#EF0107');

const matches: TablePicksInput['matches'] = [
  {
    id: 'late',
    kickoffAt: new Date('2026-12-13T15:00:00Z'),
    status: 'scheduled',
    home: ars,
    away: liv,
    result: null,
  },
  {
    id: 'done',
    kickoffAt: new Date('2026-12-13T12:30:00Z'),
    status: 'finished',
    home: liv,
    away: bre,
    result: { homeScore: 2, awayScore: 1 },
  },
];

const board = (membershipId: string, name: string, roundPoints: number, roundRank: number) => ({
  membershipId,
  name,
  placeholderName: null,
  roundPoints,
  correct: roundPoints,
  roundRank,
  tiedWith: 1,
});

// The season table's order: Ben leads the season, Ana the week.
const input: TablePicksInput = {
  round: { number: 24, state: 'live' },
  roundLabel: 'Matchweek',
  matches,
  rows: [
    { id: 'b', name: 'Ben' },
    { id: 'a', name: 'Ana', you: true },
  ],
  aroundYou: [],
  pickStyle: 'home_away',
  you: 'a',
  timeZone: 'Europe/London',
};

describe('tablePicksView', () => {
  it('follows the season table’s order, not the week’s, with each pick and the week’s points', () => {
    const view = tablePicksView({
      ...input,
      revealed: {
        board: [board('a', 'Ana', 1, 1), board('b', 'Ben', 0, 2)],
        picks: [
          { membershipId: 'a', matchId: 'done', side: 'home' },
          { membershipId: 'b', matchId: 'done', side: 'away' },
          { membershipId: 'b', matchId: 'late', side: 'home' },
        ],
      },
    });
    if (view.kind !== 'grid') throw new Error('grid expected');
    expect(view.caption).toBe('Picks in Matchweek 24');
    expect(view.sealed).toBe(false);
    expect(view.rows).toEqual([
      {
        id: 'b',
        name: 'Ben',
        week: 0,
        picks: { done: { side: 'away', outcome: 'wrong' }, late: { side: 'home' } },
      },
      {
        id: 'a',
        name: 'Ana',
        you: true,
        week: 1,
        picks: { done: { side: 'home', outcome: 'right' } },
      },
    ]);
  });

  it('puts the matches in kickoff order, with the score once played and the time before', () => {
    const view = tablePicksView({ ...input, revealed: { board: [], picks: [] } });
    if (view.kind !== 'grid') throw new Error('grid expected');
    expect(view.matches.map(({ id, line, label }) => ({ id, line, label }))).toEqual([
      { id: 'done', line: '2–1', label: 'Liverpool 2–1 Brentford, full time' },
      { id: 'late', line: '15:00', label: 'Arsenal v Liverpool, Sun 13 Dec, 15:00' },
    ]);
    expect(view.matches[0]?.home.code).toBe('LIV');
  });

  it('gives a player with no row in the week no points and no picks', () => {
    const view = tablePicksView({ ...input, revealed: { board: [], picks: [] } });
    if (view.kind !== 'grid') throw new Error('grid expected');
    expect(view.rows[0]).toEqual({ id: 'b', name: 'Ben', picks: {} });
  });

  it('shows no picks at all before they are revealed', () => {
    expect(tablePicksView(input)).toEqual({
      kind: 'note',
      text: 'Everyone’s picks show here once they open, just after the deadline.',
    });
  });

  describe('before the deadline', () => {
    const sealed = { ...input, round: { number: 25, state: 'sealed' as const } };

    it('says only whether each player is in, in a league that names who is in', () => {
      const view = tablePicksView({
        ...sealed,
        // Picks given by mistake must not show: before the deadline only the count counts.
        revealed: { board: [], picks: [{ membershipId: 'b', matchId: 'late', side: 'home' }] },
        turnout: {
          total: 2,
          players: 3,
          complete: 1,
          stillToPick: [{ membershipId: 'a', picked: 1 }],
          pickedAll: ['b'],
        },
        aroundYou: [{ id: 'imported', name: 'Sara' }],
      });
      expect(view).toEqual({
        kind: 'grid',
        caption: 'Picks in Matchweek 25',
        matches: expect.any(Array) as unknown,
        rows: [
          { id: 'b', name: 'Ben', picked: 2 },
          { id: 'a', name: 'Ana', you: true, picked: 1 },
        ],
        aroundYou: [{ id: 'imported', name: 'Sara' }],
        sealed: true,
        pickable: 2,
      });
    });

    it('gives only the count in a league that doesn’t name who is in', () => {
      expect(
        tablePicksView({
          ...sealed,
          turnout: { total: 2, players: 120, complete: 34, stillToPick: null, pickedAll: null },
        }),
      ).toEqual({
        kind: 'note',
        text: 'Picks are sealed until kickoff. 34 of 120 players are in.',
      });
    });

    it('says the picks are sealed for a round nobody can pick yet', () => {
      expect(tablePicksView(sealed)).toEqual({
        kind: 'note',
        text: 'Picks are sealed until kickoff.',
      });
    });
  });
});
