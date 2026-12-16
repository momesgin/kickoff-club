import { isPoolSeasonFinished, listPlayerPools, listPoolMembers } from '@kickoff/db';

import { ActionError } from './context.ts';

import type { ActionContext } from './context.ts';

export type AdminRole = 'admin' | 'co_admin';

/** The person's role when they run the pool, or an `ActionError` when they don't. */
export const requirePoolAdmin = async (
  { db, userId }: ActionContext,
  poolId: string,
): Promise<AdminRole> => {
  const pool = (await listPlayerPools(db, userId)).find((entry) => entry.poolId === poolId);
  if (pool?.role === 'admin' || pool?.role === 'co_admin') return pool.role;
  throw new ActionError('Only the league’s admins can do this.');
};

/**
 * Refuses a change to a pool whose season is over: it stays as a record to look back on (#412).
 * Reading it still works.
 */
export const requireOpenPool = async ({ db }: ActionContext, poolId: string): Promise<void> => {
  if (await isPoolSeasonFinished(db, poolId)) {
    throw new ActionError('This league’s season is over, so it can’t be changed.');
  }
};

/** Everyone in the pool, for its admins. An imported member is a name from the pool's history. */
export const poolMembers = async (context: ActionContext, poolId: string) => {
  await requirePoolAdmin(context, poolId);
  return (await listPoolMembers(context.db, poolId)).map((member) => ({
    name: member.name,
    role: member.role,
    left: member.status === 'left',
    imported: member.userId === null,
    points: member.totalPoints,
  }));
};
