import 'server-only';

import { consumeRequestLimit, joinPublicPool } from '@kickoff/db';

import { database } from '../db.ts';
import { JOIN_LIMIT } from './join.ts';

import type { JoinPublicPoolResult } from '@kickoff/db';

export type JoinPublicResult = JoinPublicPoolResult | { readonly status: 'rate-limited' };

/**
 * Joins a public league from the Leagues page (#529). It counts against the same limit as asking
 * to join with an invite, so nobody can join hundreds of leagues in a loop.
 */
export const joinPublic = async (
  poolId: string,
  userId: string,
  now: Date,
): Promise<JoinPublicResult> => {
  const { db } = database();
  if (!(await consumeRequestLimit(db, `join:${userId}`, JOIN_LIMIT, now))) {
    return { status: 'rate-limited' };
  }
  return joinPublicPool(db, { poolId, userId, now });
};
