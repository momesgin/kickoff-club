import { describe, expect, it } from 'vitest';

import { leagueMeta, leagueOf, poolHref, resultsHref } from './current.ts';

describe('poolHref', () => {
  it('builds a league tab, the table by default', () => {
    expect(poolHref('a')).toBe('/leagues/a/table');
    expect(poolHref('a', 'everyone')).toBe('/leagues/a/everyone');
    expect(poolHref('a', 'everyone', '/15')).toBe('/leagues/a/everyone/15');
  });
});

describe('resultsHref', () => {
  it('builds Results, or one round of it', () => {
    expect(resultsHref()).toBe('/results');
    expect(resultsHref(15)).toBe('/results/15');
  });
});

describe('leagueOf', () => {
  const pool = {
    poolId: 'a',
    poolName: 'Sunday Picks',
    membershipId: 'm1',
    competitionSlug: 'premier-league',
    logoVersion: null,
  };

  it('keeps only what the league band needs', () => {
    expect(leagueOf({ ...pool, role: 'player' })).toEqual({
      poolId: 'a',
      poolName: 'Sunday Picks',
      logo: { fallback: 'premier-league' },
      admin: false,
    });
  });

  it('marks admins and co-admins, who get Manage', () => {
    expect(leagueOf({ ...pool, role: 'admin' }).admin).toBe(true);
    expect(leagueOf({ ...pool, role: 'co_admin' }).admin).toBe(true);
  });
});

describe('leagueMeta', () => {
  it('says how many play, how they pick and your role, as one line (#723)', () => {
    expect(leagueMeta({ players: 10, pickStyle: 'home_away', role: 'admin' })).toBe(
      '10 players · Home or Away picks · You are admin',
    );
    expect(leagueMeta({ players: 1, pickStyle: 'score', role: 'co_admin' })).toBe(
      '1 player · Score picks · You are co-admin',
    );
  });

  it('leaves out a player’s role, and the count when it isn’t known', () => {
    expect(leagueMeta({ pickStyle: 'score', role: 'player' })).toBe('Score picks');
  });
});
