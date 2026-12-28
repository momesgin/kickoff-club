// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { recapAlt, recapPicture, recapRound } from './view.ts';

import type { RoundSummary } from '../results/view.ts';
import type { RecapInput } from './view.ts';

const round = (number: number, state: RoundSummary['state']) =>
  ({ id: `r${String(number)}`, number, state }) as RoundSummary;

describe('recapRound', () => {
  it('is the finished round until the next one locks', () => {
    const scored = [{ roundId: 'r1' }, { roundId: 'r2' }];

    expect(
      recapRound([round(1, 'final'), round(2, 'final'), round(3, 'sealed')], scored)?.number,
    ).toBe(2);
    expect(
      recapRound([round(1, 'final'), round(2, 'final'), round(3, 'ongoing')], scored),
    ).toBeUndefined();
  });

  it('is nothing before the first deadline, or while a match is still to finish', () => {
    expect(recapRound([round(1, 'sealed')], [])).toBeUndefined();
    expect(recapRound([round(1, 'live')], [{ roundId: 'r1' }])).toBeUndefined();
  });

  it('waits until the round is in the league’s table', () => {
    expect(recapRound([round(1, 'final'), round(2, 'final')], [{ roundId: 'r1' }])).toBeUndefined();
  });
});

const boardRow = (name: string, over: Partial<RecapInput['board'][number]> = {}) => ({
  membershipId: name,
  name,
  placeholderName: null,
  roundPoints: 14,
  correct: 6,
  exact: 4,
  roundRank: 1,
  tiedWith: 1,
  ...over,
});

const tableRow = (name: string, over: Partial<RecapInput['table'][number]> = {}) => ({
  membershipId: name,
  name,
  placeholderName: null,
  roundPoints: 5,
  totalPoints: 100,
  rank: 1,
  tiedWith: 1,
  players: 3,
  ...over,
});

const input: RecapInput = {
  league: 'Office Picks',
  round: 'Matchweek 17',
  pickStyle: 'score',
  board: [boardRow('Sara'), boardRow('Jo', { roundPoints: 8, roundRank: 2 })],
  table: [
    tableRow('Jo', { totalPoints: 120 }),
    tableRow('Sara', { roundPoints: 14, totalPoints: 118, rank: 2, tiedWith: 2 }),
    tableRow('Amir', { roundPoints: -2, totalPoints: 118, rank: 2, tiedWith: 2 }),
  ],
  previousRanks: new Map([
    ['Jo', 1],
    ['Sara', 3],
  ]),
  counted: 10,
};

describe('recapPicture', () => {
  it('names the round’s winner and shows the table', () => {
    const picture = recapPicture(input);

    expect(picture).toMatchObject({
      winnerLabel: 'Round winner',
      winners: ['Sara'],
      points: '14 points',
      detail: '4 exact scores · 2 right results',
    });
    expect(picture?.rows[0]).toEqual({
      place: '1',
      change: 0,
      name: 'Jo',
      roundPoints: '+5',
      total: '120',
      winner: false,
    });
    expect(picture?.rows[1]).toMatchObject({ place: '=2', change: 1, winner: true });
    // Wasn't in the table before: no places moved. A minus sign, not a hyphen.
    expect(picture?.rows[2]).toMatchObject({ change: 0, roundPoints: '\u22122' });
    expect(picture?.more).toBeUndefined();
  });

  it('has no places moved in the league’s first round', () => {
    const { previousRanks, ...first } = input;

    expect(previousRanks).toBeDefined();
    expect(recapPicture(first)?.rows[0]).not.toHaveProperty('change');
  });

  it('counts right picks in a home or away league', () => {
    expect(
      recapPicture({
        ...input,
        pickStyle: 'home_away',
        board: [boardRow('Sara', { roundPoints: 1, correct: 1, exact: 0 })],
      }),
    ).toMatchObject({ points: '1 point', detail: '1 of 10 right' });
  });

  it('names up to three winners who share the round', () => {
    const picture = recapPicture({
      ...input,
      board: [boardRow('Sara', { tiedWith: 2 }), boardRow('Jo', { tiedWith: 2 })],
    });

    expect(picture).toMatchObject({
      winnerLabel: 'Round winners',
      winners: ['Sara', 'Jo'],
      points: '14 points each',
    });
    expect(picture?.detail).toBeUndefined();
  });

  it('counts the winners when there are more than three', () => {
    const board = ['Sara', 'Jo', 'Amir'].map((name) => boardRow(name, { tiedWith: 5 }));

    expect(recapPicture({ ...input, board })?.winners).toEqual(['5 players']);
  });

  it('counts the players who don’t fit', () => {
    const table = input.table.map((row) => ({ ...row, players: 27 }));

    expect(recapPicture({ ...input, table })?.more).toBe('and 24 more players');
  });

  it('uses an imported player’s name', () => {
    const board = [boardRow('x', { name: null, placeholderName: 'Dev' })];

    expect(recapPicture({ ...input, board })?.winners).toEqual(['Dev']);
  });

  it('is nothing when nobody is in the table', () => {
    expect(recapPicture({ ...input, board: [], table: [] })).toBeUndefined();
  });
});

describe('recapAlt', () => {
  it('says who won and the table', () => {
    const picture = recapPicture(input);
    expect(picture && recapAlt(picture)).toBe(
      'Office Picks, Matchweek 17. Round winner: Sara, 14 points. Table: 1 Jo 120, =2 Sara 118, =2 Amir 118.',
    );
  });
});
