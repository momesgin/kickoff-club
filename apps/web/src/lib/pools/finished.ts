import 'server-only';

import { isPoolSeasonFinished } from '@kickoff/db';

import { database } from '../db.ts';

/** Why a change to a finished pool is refused (#412). */
export const finishedMessage = 'This league’s season is over, so it can’t be changed.';

/**
 * The pool's season is over, so the pool is read-only (#412). Worked out from the matches, as on
 * My picks (#411): nothing has to mark it, and a postponed match keeps it open.
 */
export const isPoolFinished = (poolId: string): Promise<boolean> =>
  isPoolSeasonFinished(database().db, poolId);
