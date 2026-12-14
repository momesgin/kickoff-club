import { listPlayerPools } from '@kickoff/db';

import type { Database } from '@kickoff/db';

export interface PoolToolsOptions {
  readonly db: Database;
  /** The admin using the assistant. */
  readonly userId: string;
  /** The pool the assistant works on. The model can't choose another. */
  readonly poolId: string;
  readonly now?: () => Date;
}

/** Thrown when the person may not use the assistant, or make a change, on this pool. */
export class NotPoolAdminError extends Error {
  constructor() {
    super('Only the pool’s admins can use the assistant.');
    this.name = 'NotPoolAdminError';
  }
}

/** The person's role in the pool when they run it. Throws for players and people outside it. */
export const adminRole = async (
  db: Database,
  userId: string,
  poolId: string,
): Promise<'admin' | 'co_admin'> => {
  const pool = (await listPlayerPools(db, userId)).find((entry) => entry.poolId === poolId);
  if (pool?.role !== 'admin' && pool?.role !== 'co_admin') throw new NotPoolAdminError();
  return pool.role;
};
