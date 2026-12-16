// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { MOST_PER_READING, spendCaps } from './budget.ts';

describe('budget', () => {
  it('caps a league at $1 and everyone at the configured total', () => {
    expect(spendCaps(400)).toEqual({ perPool: 100_000_000, total: 400_000_000 });
  });

  it('books under a cent per reading', () => {
    expect(MOST_PER_READING).toBeLessThan(1_000_000);
  });
});
