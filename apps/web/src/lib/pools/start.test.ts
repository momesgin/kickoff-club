// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { countsRound } from './start.ts';

describe('countsRound', () => {
  it('counts every round in a league for the whole season', () => {
    expect(countsRound({ startsFromRound: null }, 1)).toBe(true);
  });

  it('counts from the round the league starts with', () => {
    expect([19, 20, 21].map((number) => countsRound({ startsFromRound: 20 }, number))).toEqual([
      false,
      true,
      true,
    ]);
  });
});
