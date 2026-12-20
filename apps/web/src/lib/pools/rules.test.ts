// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { scoringRules } from './rules.ts';

describe('scoringRules', () => {
  it('explains home or away scoring, with what a draw means', () => {
    expect(
      scoringRules({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 }),
    ).toEqual([
      { label: 'Correct pick', value: '1 point' },
      { label: 'You pick', value: 'The score, read as home or away' },
      { label: 'A draw', value: 'Counts for the away team' },
      { label: 'Missed pick', value: '0 points' },
    ]);
  });

  it('explains score picks with their fixed points, whatever the settings say', () => {
    expect(
      scoringRules({ pickStyle: 'score', pointsPerCorrectPick: 3, missedPickPoints: 1 }),
    ).toEqual([
      { label: 'You pick', value: 'The score' },
      { label: 'Exact score', value: '3 points' },
      { label: 'Right result', value: '1 point' },
      { label: 'Missed pick', value: '0 points' },
    ]);
  });
});
