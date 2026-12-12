import { describe, expect, it } from 'vitest';

import { roundTitle } from './round-title.ts';

describe('roundTitle', () => {
  it('is the label and number for a numbered round', () => {
    expect(roundTitle('Matchweek', { number: 14, name: null })).toBe('Matchweek 14');
    expect(roundTitle('Matchday', { number: 3 })).toBe('Matchday 3');
  });

  it('is the round’s own name when it has one', () => {
    expect(roundTitle('Matchday', { number: 11, name: 'Round of 16, 1st leg' })).toBe(
      'Round of 16, 1st leg',
    );
  });
});
