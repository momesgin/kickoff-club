import { describe, expect, it } from 'vitest';

import { aroundWindow, clampPage, pageCount, pageOf, pageOffset } from './paging.ts';

describe('paging', () => {
  it('counts pages, with at least one', () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(50)).toBe(1);
    expect(pageCount(51)).toBe(2);
    expect(pageCount(200, 100)).toBe(2);
  });

  it('finds the page a position is on, and its offset', () => {
    expect(pageOf(1)).toBe(1);
    expect(pageOf(50)).toBe(1);
    expect(pageOf(51)).toBe(2);
    expect(pageOffset(1)).toBe(0);
    expect(pageOffset(3)).toBe(100);
    expect(pageOffset(2, 20)).toBe(20);
  });

  it('keeps a page inside the pages there are', () => {
    expect(clampPage(0, 4)).toBe(1);
    expect(clampPage(9, 4)).toBe(4);
    expect(clampPage(2.7, 4)).toBe(2);
    expect(clampPage(3, 0)).toBe(1);
  });

  it('gives the rows around a player who is not on the page', () => {
    expect(aroundWindow({ position: 137, page: 1 })).toEqual({ offset: 134, limit: 5 });
    // Near the top of the table there are fewer rows above.
    expect(aroundWindow({ position: 2, page: 3 })).toEqual({ offset: 0, limit: 4 });
    expect(aroundWindow({ position: 30, page: 1 })).toBeUndefined();
    expect(aroundWindow({ position: undefined, page: 1 })).toBeUndefined();
  });
});
