/** Cookie that remembers which pool the player last opened, so every tab shows that pool. */
export const poolCookie = 'kc-pool';
/** A year: the choice stands until the player switches. */
export const poolCookieMaxAge = 60 * 60 * 24 * 365;

/** Where switching pool lands: one of the player's tabs. */
export type PoolDestination = 'picks' | 'results' | 'table';

const destinations: ReadonlySet<string> = new Set<PoolDestination>(['picks', 'results', 'table']);

/** The tab named in a switch link's `?to=`, or My picks for anything else. */
export const poolDestination = (to: string | null): PoolDestination =>
  to !== null && destinations.has(to) ? (to as PoolDestination) : 'picks';

/** The link that opens a pool: it remembers the choice, then goes to the tab. */
export const openPoolHref = (poolId: string, to: PoolDestination = 'picks'): string =>
  to === 'picks' ? `/pools/${poolId}` : `/pools/${poolId}?to=${to}`;

/**
 * The pool to show: the one the cookie names if the player is still in it, else their first.
 * A stale or tampered cookie can only ever pick among the player's own pools.
 */
export const choosePool = <Pool extends { readonly poolId: string }>(
  pools: readonly Pool[],
  chosen: string | undefined,
): Pool | undefined => pools.find((pool) => pool.poolId === chosen) ?? pools[0];

interface NamedPool {
  readonly poolId: string;
  readonly poolName: string;
}

/**
 * What the pool switcher needs, and nothing more: the props cross to the browser, so they leave
 * out membership ids and the rest of the pool rows.
 */
export const switcherOf = (pools: readonly NamedPool[], current: NamedPool) => ({
  current: { poolId: current.poolId, poolName: current.poolName },
  pools: pools.map(({ poolId, poolName }) => ({ poolId, poolName })),
});
