import { describe, expect, it } from 'vitest';

import { chooseSeason } from './season.ts';

describe('chooseSeason', () => {
  it('gives nothing to a player with no league', () => {
    expect(chooseSeason([])).toBeUndefined();
  });

  it('prefers a season still going over one that is over', () => {
    expect(
      chooseSeason([
        { seasonId: 'last', finished: true },
        { seasonId: 'this', finished: false },
      ])?.seasonId,
    ).toBe('this');
  });

  it('prefers the season with the soonest open deadline', () => {
    expect(
      chooseSeason([
        { seasonId: 'a', finished: false },
        { seasonId: 'b', finished: false, openDeadline: new Date('2026-12-20T12:00:00Z') },
        { seasonId: 'c', finished: false, openDeadline: new Date('2026-12-19T12:00:00Z') },
      ])?.seasonId,
    ).toBe('c');
  });

  it('falls back to the first season once every season is over', () => {
    expect(
      chooseSeason([
        { seasonId: 'a', finished: true },
        { seasonId: 'b', finished: true },
      ])?.seasonId,
    ).toBe('a');
  });
});
