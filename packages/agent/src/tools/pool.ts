import { ActionError, requirePoolAdmin } from '@kickoff/pool-actions';

import { ToolError } from '../loop.ts';

import type { Database } from '@kickoff/db';
import type { AdminRole } from '@kickoff/pool-actions';

export interface PoolToolsOptions {
  readonly db: Database;
  /** The admin using the assistant. */
  readonly userId: string;
  /** The pool the assistant works on. The model can't choose another. */
  readonly poolId: string;
  readonly now?: () => Date;
}

/** Thrown when the person may not use the assistant on this pool. */
export class NotPoolAdminError extends Error {
  constructor() {
    super('Only the league’s admins can use the assistant.');
    this.name = 'NotPoolAdminError';
  }
}

/** The person's role in the pool when they run it. Throws for players and people outside it. */
export const adminRole = async (
  db: Database,
  userId: string,
  poolId: string,
): Promise<AdminRole> => {
  try {
    return await requirePoolAdmin({ db, userId, now: () => new Date() }, poolId);
  } catch (error) {
    throw error instanceof ActionError ? new NotPoolAdminError() : error;
  }
};

/** Runs a pool action. A problem the person can fix goes back to the model as a ToolError. */
export const fromAction = async <T>(action: () => Promise<T>): Promise<T> => {
  try {
    return await action();
  } catch (error) {
    throw error instanceof ActionError ? new ToolError(error.message) : error;
  }
};
