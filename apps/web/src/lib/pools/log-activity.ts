import 'server-only';

import { recordActivity } from '@kickoff/db';

import { database } from '../db.ts';

import type { ActivityDetails } from '@kickoff/db';

/**
 * Adds an admin action to the pool's activity log (#44). Called after the action has worked. If
 * writing the line fails, the action still stands: the failure is logged, not shown.
 */
export const logActivity = async (
  poolId: string,
  actorId: string,
  details: ActivityDetails,
): Promise<void> => {
  try {
    await recordActivity(database().db, { poolId, actorId, details, now: new Date() });
  } catch (error) {
    console.error(
      'Activity log line failed to save',
      error instanceof Error ? error.name : 'unknown',
    );
  }
};
