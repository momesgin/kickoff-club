import { describe, expect, it } from 'vitest';

import { formatDollars, readingCost } from './cost.ts';

describe('readingCost', () => {
  it('prices a reading in millionths of a cent', () => {
    // 1,840 in at $0.10/M + 2,210 out at $0.50/M = $0.000184 + $0.001105.
    const cost = readingCost('claude-haiku-5-5', { inputTokens: 1840, outputTokens: 2210 });
    expect(cost).toBe(128_900);
    expect(formatDollars(cost)).toBe('$0.0013');
  });

  it('refuses a model it has no price for', () => {
    expect(() => readingCost('claude-unknown', { inputTokens: 1, outputTokens: 1 })).toThrow();
  });
});
