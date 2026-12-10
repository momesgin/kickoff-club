import 'server-only';

import { listPlayerPools } from '@kickoff/db';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { getCurrentUser } from '../auth/server.ts';
import { database } from '../db.ts';
import { choosePool, poolCookie, poolHref } from './current.ts';

import type { PoolTab } from './current.ts';
import type { PlayerPool } from '@kickoff/db';

export interface PlayerPools {
  /** Every pool the player is in, for the switcher. */
  readonly pools: readonly PlayerPool[];
  /** The one to show. */
  readonly pool: PlayerPool;
}

/**
 * The pool a page's URL names, with the player's other pools. Not found unless the player is an
 * active member, so a pool id gives nothing away to anyone outside it.
 */
export const loadPool = async (userId: string, poolId: string): Promise<PlayerPools> => {
  const pools = await listPlayerPools(database().db, userId);
  const pool = pools.find((candidate) => candidate.poolId === poolId);
  if (!pool) notFound();
  return { pools, pool };
};

/** The player's pools and the one they opened last (or their first), if any. */
export const loadLastPool = async (
  userId: string,
): Promise<{ readonly pools: readonly PlayerPool[]; readonly pool: PlayerPool | undefined }> => {
  const [pools, cookieStore] = await Promise.all([
    listPlayerPools(database().db, userId),
    cookies(),
  ]);
  return { pools, pool: choosePool(pools, cookieStore.get(poolCookie)?.value) };
};

/**
 * For the old pool-less links (`/picks`, `/results/15`, `/table`), which emails sent before pools
 * had their own URLs still point to: on to the same tab of the last pool, Your pools without one,
 * or sign-in when signed out. Route handlers call it, so the redirect is a real HTTP one.
 */
export const redirectToLastPool = async (tab: PoolTab, rest = ''): Promise<never> => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const { pool } = await loadLastPool(user.id);
  redirect(pool ? poolHref(pool.poolId, tab, rest) : '/pools');
};
