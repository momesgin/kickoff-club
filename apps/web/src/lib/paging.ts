import { PAGE_SIZE } from '@kickoff/core';

import type { Route } from 'next';

/** The `?page=` of a table or list (#449): a plain whole number from 1, else undefined. */
export const parsePage = (raw: string | string[] | undefined): number | undefined => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value !== undefined && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : undefined;
};

const count = new Intl.NumberFormat('en-GB');

/** "51–100 of 1,240 players": where a page's rows are. */
export const pageLabel = (page: number, total: number, size: number = PAGE_SIZE): string => {
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, total);
  return `${count.format(first)}–${count.format(last)} of ${count.format(total)} players`;
};

/** A page of a table or list: its address with `?page=`. */
export const pageHref = (base: Route, page: number): Route =>
  `${base}?page=${String(page)}` as Route;

/** The Pager's links for a page: the pages either side, when there are any. */
export const pagerLinks = (base: Route, page: number, pages: number) => ({
  ...(page > 1 && { previous: pageHref(base, page - 1) }),
  ...(page < pages && { next: pageHref(base, page + 1) }),
});
