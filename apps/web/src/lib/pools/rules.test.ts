// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { scoringRules } from './rules.ts';

describe('scoringRules', () => {
  it('explains home or away scoring, with what a draw means', () => {
    expect(
      scoringRules({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 }),
    ).toEqual([
      { label: 'Correct pick', value: '1 point' },
      { label: 'A draw', value: 'Counts as Away' },
    ]);
  });

  it('names the points for a missed pick only when there are some', () => {
    expect(
      scoringRules({ pickStyle: 'home_away', pointsPerCorrectPick: 2, missedPickPoints: 1 }),
    ).toEqual([
      { label: 'Correct pick', value: '2 points' },
      { label: 'A draw', value: 'Counts as Away' },
      { label: 'Missed pick', value: '1 point' },
    ]);
  });

  it('explains score picks with their fixed points, whatever the settings say', () => {
    expect(
      scoringRules({ pickStyle: 'score', pointsPerCorrectPick: 3, missedPickPoints: 1 }),
    ).toEqual([
      { label: 'Exact score', value: '3 points' },
      { label: 'Right result', value: '1 point' },
    ]);
  });
});
