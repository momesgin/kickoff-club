import { describe, expect, it } from 'vitest';

import { isSeasonOver, poolRecap } from './season.ts';

import type { MatchStatus } from '../scoring/types.ts';
import type { RecapRow, SeasonEndRound } from './season.ts';

const locked = new Date('2027-05-23T15:00:00Z');
const round = (lockedAt: Date | null, ...statuses: MatchStatus[]): SeasonEndRound => ({
  lockedAt,
  matches: statuses.map((status) => ({ status })),
});

describe('isSeasonOver', () => {
  it('is over once every match is played and every round has locked', () => {
    expect(isSeasonOver([round(locked, 'finished', 'finished'), round(locked, 'finished')])).toBe(
      true,
    );
  });

  it('is not over while a match is still to come or being played', () => {
    expect(isSeasonOver([round(locked, 'finished'), round(null, 'scheduled')])).toBe(false);
    expect(isSeasonOver([round(locked, 'finished'), round(locked, 'live')])).toBe(false);
  });

  it('waits for a postponed match, even after the last round', () => {
    expect(isSeasonOver([round(locked, 'finished', 'postponed'), round(locked, 'finished')])).toBe(
      false,
    );
  });

  it('doesn’t wait for a cancelled match', () => {
    expect(isSeasonOver([round(locked, 'finished', 'cancelled'), round(null, 'cancelled')])).toBe(
      true,
    );
  });

  it('waits for the last round to lock, so its picks are revealed first', () => {
    expect(isSeasonOver([round(locked, 'finished'), round(null, 'finished')])).toBe(false);
  });

  it('is not over for a season with no match played', () => {
    expect(isSeasonOver([])).toBe(false);
    expect(isSeasonOver([round(null, 'cancelled')])).toBe(false);
  });
});

const row = (
  roundNumber: number,
  membershipId: string,
  rank: number,
  totalPoints: number,
  correct = 0,
  wrong = 0,
  missed = 0,
  exact = 0,
): RecapRow => ({
  roundNumber,
  membershipId,
  name: membershipId.toUpperCase(),
  rank,
  totalPoints,
  correct,
  exact,
  wrong,
  missed,
});

describe('poolRecap', () => {
  it('gives the leader, the table size and each player’s place and picks', () => {
    const recap = poolRecap(
      [
        row(1, 'sara', 1, 2, 2, 1, 0),
        row(1, 'kim', 2, 1, 1, 2, 0),
        row(2, 'sara', 2, 3, 1, 2, 0),
        row(2, 'kim', 1, 4, 3, 0, 0),
      ],
      'home_away',
    );

    expect(recap.tableSize).toBe(2);
    expect(recap.leaders).toEqual({ names: ['KIM'], points: 4 });
    expect(recap.standings.get('sara')).toEqual({
      rank: 2,
      shared: false,
      points: 3,
      correct: 3,
      exact: null,
      picks: 6,
      rounds: 2,
    });
  });

  it('counts exact scores in a score league', () => {
    const recap = poolRecap(
      [row(1, 'sara', 1, 4, 2, 1, 0, 1), row(2, 'sara', 1, 7, 2, 0, 1, 1)],
      'score',
    );

    expect(recap.standings.get('sara')).toMatchObject({ correct: 4, exact: 2, picks: 6 });
  });

  it('names everyone who shares first place, and marks a shared place', () => {
    const recap = poolRecap(
      [row(1, 'sara', 1, 5), row(1, 'kim', 1, 5), row(1, 'ali', 3, 2)],
      'score',
    );

    expect(recap.leaders).toEqual({ names: ['KIM', 'SARA'], points: 5 });
    expect(recap.standings.get('kim')?.shared).toBe(true);
    expect(recap.standings.get('ali')?.shared).toBe(false);
  });

  it('keeps a player who left before the last round, without a shared place', () => {
    const recap = poolRecap(
      [row(1, 'sara', 1, 3), row(1, 'kim', 1, 3), row(2, 'sara', 1, 4)],
      'score',
    );

    expect(recap.tableSize).toBe(1);
    expect(recap.standings.get('kim')).toMatchObject({ rank: 1, shared: false, rounds: 1 });
  });

  it('has no leader and no standings before the first table', () => {
    const recap = poolRecap([], 'score');

    expect(recap).toEqual({ tableSize: 0, leaders: null, standings: new Map() });
  });
});
