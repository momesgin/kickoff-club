import { desc, isNotNull } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';

import type { Database } from '../database.ts';

/** The newest pick deadline that has passed, in any competition, or null before the first one. */
export const getLastDeadline = async (db: Database): Promise<Date | null> => {
  const [round] = await db
    .select({ lockedAt: rounds.lockedAt })
    .from(rounds)
    .where(isNotNull(rounds.lockedAt))
    .orderBy(desc(rounds.lockedAt))
    .limit(1);
  return round?.lockedAt ?? null;
};
