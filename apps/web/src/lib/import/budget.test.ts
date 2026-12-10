// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { formatCents, MOST_PER_READING, spendCaps } from './budget.ts';

describe('budget', () => {
  it('caps a pool at $1 and everyone at the configured total', () => {
    expect(spendCaps(400)).toEqual({ perPool: 100_000_000, total: 400_000_000 });
  });

  it('books under a cent per reading', () => {
    expect(MOST_PER_READING).toBeLessThan(1_000_000);
  });

  it('shows small amounts to a tenth of a cent', () => {
    expect(formatCents(45_000)).toBe('0.0¢');
    expect(formatCents(3_300_000)).toBe('3.3¢');
    expect(formatCents(50_000_000)).toBe('50¢');
  });
});
