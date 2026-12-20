// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { homeAwayNote, scoreRules } from './rules.ts';

describe('scoreRules', () => {
  it('lists the fixed points of a score league', () => {
    expect(scoreRules).toEqual([
      { label: 'Exact score', value: '3 points' },
      { label: 'Right result', value: '1 point' },
    ]);
  });
});

describe('homeAwayNote', () => {
  it('explains home or away scoring, with what a draw means', () => {
    const rules = { pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 } as const;
    expect(homeAwayNote('Brothers', rules)).toBe(
      'Brothers reads Home or Away from your score. The right one is 1 point, and a draw counts as Away.',
    );
  });

  it('names the points for a missed pick only when there are some', () => {
    const rules = { pickStyle: 'home_away', pointsPerCorrectPick: 2, missedPickPoints: 1 } as const;
    expect(homeAwayNote('Brothers', rules)).toContain('A missed pick is 1 point.');
  });
});
