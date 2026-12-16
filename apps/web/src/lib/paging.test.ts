import { describe, expect, it } from 'vitest';

import { pageHref, pageLabel, pagerLinks, parsePage } from './paging.ts';

import type { Route } from 'next';

describe('paging', () => {
  it('reads only plain page numbers', () => {
    expect(parsePage('3')).toBe(3);
    expect(parsePage(['2', '5'])).toBe(2);
    expect(parsePage(undefined)).toBeUndefined();
    expect(parsePage('0')).toBeUndefined();
    expect(parsePage('03')).toBeUndefined();
    expect(parsePage('1e2')).toBeUndefined();
  });

  it('says where the rows of a page are', () => {
    expect(pageLabel(1, 200)).toBe('1–50 of 200 players');
    expect(pageLabel(2, 1240)).toBe('51–100 of 1,240 players');
    expect(pageLabel(25, 1240)).toBe('1,201–1,240 of 1,240 players');
  });

  it('links to the pages either side', () => {
    const base = '/leagues/x/table' as Route;
    expect(pageHref(base, 2)).toBe('/leagues/x/table?page=2');
    expect(pagerLinks(base, 1, 3)).toEqual({ next: '/leagues/x/table?page=2' });
    expect(pagerLinks(base, 3, 3)).toEqual({ previous: '/leagues/x/table?page=2' });
    expect(pagerLinks(base, 1, 1)).toEqual({});
  });
});
