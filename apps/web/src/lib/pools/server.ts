import 'server-only';

import { listPlayerPools } from '@kickoff/db';
import { cookies } from 'next/headers';

import { database } from '../db.ts';
import { choosePool, poolCookie } from './current.ts';

import type { PlayerPool } from '@kickoff/db';

export interface CurrentPools {
  /** Every pool the player is in, for the switcher. */
  readonly pools: readonly PlayerPool[];
  /** The one the tabs show; undefined for a player with no pool. */
  readonly pool: PlayerPool | undefined;
}

/** The player's pools and the one they last opened. */
export const loadCurrentPool = async (userId: string): Promise<CurrentPools> => {
  const [pools, cookieStore] = await Promise.all([
    listPlayerPools(database().db, userId),
    cookies(),
  ]);
  return { pools, pool: choosePool(pools, cookieStore.get(poolCookie)?.value) };
};
