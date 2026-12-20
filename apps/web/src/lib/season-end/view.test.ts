import { poolRecap } from '@kickoff/core';
import { describe, expect, it } from 'vitest';

import { seasonOverView } from './view.ts';

import type { RecapRow } from '@kickoff/core';

const row = (membershipId: string, name: string, rank: number, totalPoints: number): RecapRow => ({
  roundNumber: 38,
  membershipId,
  name,
  rank,
  totalPoints,
  correct: totalPoints,
  exact: 40,
  wrong: 380 - totalPoints,
  missed: 0,
});

const pool = { poolName: 'Local League' };

describe('seasonOverView', () => {
  const recap = poolRecap([row('m-sara', 'Sara', 1, 243), row('m-mo', 'Mo', 2, 229)], 'home_away');

  it('names the winner and gives the player’s place, points and right picks', () => {
    expect(seasonOverView(recap, { ...pool, membershipId: 'm-mo' })).toEqual({
      winner: 'Sara won Local League with 243 points',
      mine: { place: '2nd of 2', points: '229', correct: '229 of 380', exact: null },
    });
  });

  it('gives exact scores in a score league', () => {
    const scored = poolRecap([row('m-mo', 'Mo', 1, 229)], 'score');
    expect(seasonOverView(scored, { ...pool, membershipId: 'm-mo' }).mine?.exact).toBe('40');
  });

  it('speaks to the winner', () => {
    expect(seasonOverView(recap, { ...pool, membershipId: 'm-sara' }).winner).toBe(
      'You won Local League with 243 points',
    );
  });

  it('names everyone who shared first place', () => {
    const shared = poolRecap(
      [row('m-sara', 'Sara', 1, 243), row('m-kim', 'Kim', 1, 243)],
      'home_away',
    );
    const view = seasonOverView(shared, { ...pool, membershipId: 'm-kim' });
    expect(view.winner).toBe('Kim and Sara shared first place in Local League with 243 points');
    expect(view.mine?.place).toBe('=1st of 2');
  });

  it('leaves the stats out for a player with no place on the table', () => {
    expect(seasonOverView(recap, { ...pool, membershipId: 'm-new' }).mine).toBeNull();
  });

  it('says nothing about a winner when no round was revealed', () => {
    expect(seasonOverView(poolRecap([], 'score'), { ...pool, membershipId: 'm-mo' })).toEqual({
      winner: null,
      mine: null,
    });
  });
});
