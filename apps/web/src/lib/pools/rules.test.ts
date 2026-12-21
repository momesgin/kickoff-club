// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { homeAwayNotes, listNames, scoreRules } from './rules.ts';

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
      'Brothers reads Home or Away from your score. The right one is 1 point, and a draw counts as Away.',
    ]);
  });

  it('names the points for a missed pick only when there are some', () => {
    expect(homeAwayNotes([league('Brothers', 2, 1)])[0]).toContain('A missed pick is 1 point.');
  });

  it('gives leagues that count the same one note (#546)', () => {
    expect(homeAwayNotes([league('Local'), league('Office'), league('Family', 2)])).toEqual([
      'Local and Office read Home or Away from your score. The right one is 1 point, and a draw counts as Away.',
      'Family reads Home or Away from your score. The right one is 2 points, and a draw counts as Away.',
    ]);
  });
});

describe('listNames', () => {
  it('joins names the way a sentence does', () => {
    expect(listNames(['A'])).toBe('A');
    expect(listNames(['A', 'B'])).toBe('A and B');
    expect(listNames(['A', 'B', 'C'])).toBe('A, B and C');
  });
});
