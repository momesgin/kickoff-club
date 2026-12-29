// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { countsInLine, homeAwayNotes, listNames, scoreRules } from './rules.ts';

describe('scoreRules', () => {
  it('lists the fixed points of a score league', () => {
    expect(scoreRules).toEqual([
      { label: 'Exact score', value: '3 points' },
      { label: 'Right result', value: '1 point' },
    ]);
  });
});

describe('homeAwayNotes', () => {
  const league = (poolName: string, pointsPerCorrectPick = 1, missedPickPoints = 0) =>
    ({ poolName, pickStyle: 'home_away', pointsPerCorrectPick, missedPickPoints }) as const;

  it('explains home or away scoring, with what a draw means', () => {
    expect(homeAwayNotes([league('Brothers')])).toEqual([
      'Brothers reads Home or Away from your score. Home is the team on the left, and a draw counts as Away. A right pick is 1 point.',
    ]);
  });

  it('names the points for a missed pick only when there are some', () => {
    expect(homeAwayNotes([league('Brothers', 2, 1)])[0]).toContain('A missed pick is 1 point.');
  });

  it('gives leagues that count the same one note (#546)', () => {
    expect(homeAwayNotes([league('Local'), league('Office'), league('Family', 2)])).toEqual([
      'Local and Office read Home or Away from your score. Home is the team on the left, and a draw counts as Away. A right pick is 1 point.',
      'Family reads Home or Away from your score. Home is the team on the left, and a draw counts as Away. A right pick is 2 points.',
    ]);
  });
});

describe('countsInLine', () => {
  const league = (poolName: string, startsFromRound: number | null = null) => ({
    poolName,
    startsFromRound,
  });

  it('names every league once they have all started', () => {
    const leagues = [league('Brothers'), league('EPL', 20)];
    expect(countsInLine(leagues, 'Matchweek', 20)).toBe('Your picks count in Brothers and EPL.');
    expect(countsInLine(leagues, 'Matchweek', undefined)).toBe(
      'Your picks count in Brothers and EPL.',
    );
  });

  it('says when a league that hasn’t started begins (#653)', () => {
    expect(countsInLine([league('Brothers'), league('EPL', 20)], 'Matchweek', 18)).toBe(
      'Your picks count in Brothers. EPL starts with Matchweek 20.',
    );
    expect(countsInLine([league('EPL', 20)], 'Matchweek', 18)).toBe(
      'Matchweek 18 doesn’t count in your leagues yet. EPL starts with Matchweek 20.',
    );
  });
});

describe('listNames', () => {
  it('joins names the way a sentence does', () => {
    expect(listNames(['A'])).toBe('A');
    expect(listNames(['A', 'B'])).toBe('A and B');
    expect(listNames(['A', 'B', 'C'])).toBe('A, B and C');
  });
});
