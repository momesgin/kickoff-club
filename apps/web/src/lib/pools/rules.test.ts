// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { scoringRules } from './rules.ts';

describe('scoringRules', () => {
  it('explains home or away scoring, with what a draw means', () => {
    expect(
      scoringRules({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 }),
    ).toEqual([
      { label: 'Correct pick', value: '1 point' },
      { label: 'You pick', value: 'Home or away' },
      { label: 'A draw', value: 'Counts for the away team' },
      { label: 'Missed pick', value: '0 points' },
    ]);
  });

  it('explains home, draw or away scoring and points for a missed pick', () => {
    expect(
      scoringRules({ pickStyle: 'home_draw_away', pointsPerCorrectPick: 3, missedPickPoints: 1 }),
    ).toEqual([
      { label: 'Correct pick', value: '3 points' },
      { label: 'You pick', value: 'Home, draw or away' },
      { label: 'Missed pick', value: '1 point' },
    ]);
  });
});
