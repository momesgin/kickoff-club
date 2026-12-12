import { poolLogo } from './pool-logo.ts';

import type { Route } from 'next';

/**
 * Cookie that remembers the pool the player opened last. Only a hint, for where `/` and the old
 * `/picks`-style links land: every pool page names its pool in the URL and checks it.
 */
export const poolCookie = 'kc-pool';
/** A year: the hint stands until the player opens another pool. */
export const poolCookieMaxAge = 60 * 60 * 24 * 365;

/** A player tab inside a pool. */
export type PoolTab = 'picks' | 'results' | 'table';

/**
 * A pool's tab, e.g. `/pools/<id>/table`. `rest` goes after it: `/pools/<id>/results/15`. Typed as
 * a route: every tab exists under `/pools/[poolId]`, and callers only add a round number.
 */
export const poolHref = (poolId: string, tab: PoolTab = 'picks', rest = ''): Route =>
  `/pools/${poolId}/${tab}${rest}` as Route;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const POOL_PAGE = new RegExp(`^/pools/(${UUID})(?:/|$)`, 'i');

/** The pool a path opens, for the hint cookie; undefined off the pool pages. */
export const poolIdInPath = (pathname: string): string | undefined =>
  POOL_PAGE.exec(pathname)?.[1]?.toLowerCase();

/**
 * The pool to land on: the one the cookie names if the player is still in it, else their first.
 * A stale or tampered cookie can only ever pick among the player's own pools.
 */
export const choosePool = <Pool extends { readonly poolId: string }>(
  pools: readonly Pool[],
  chosen: string | undefined,
): Pool | undefined => pools.find((pool) => pool.poolId === chosen) ?? pools[0];

interface NamedPool {
  readonly poolId: string;
  readonly poolName: string;
  readonly role?: 'admin' | 'co_admin' | 'player';
  readonly competitionSlug: string;
  readonly logoVersion: string | null;
}

/**
 * What the pool switcher needs, and nothing more: the props cross to the browser, so they leave
 * out membership ids and the rest of the pool rows.
 */
export const switcherOf = (pools: readonly NamedPool[], current: NamedPool) => ({
  current: {
    poolId: current.poolId,
    poolName: current.poolName,
    logo: poolLogo(current),
    // Admins and co-admins get their tools in the switcher.
    admin: current.role !== undefined && current.role !== 'player',
  },
  pools: pools.map((pool) => ({
    poolId: pool.poolId,
    poolName: pool.poolName,
    logo: poolLogo(pool),
  })),
});
