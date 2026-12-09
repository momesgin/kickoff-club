import { sql } from 'drizzle-orm';

import { requestLimits } from '../schema/request-limits.ts';

import type { Database } from '../database.ts';

export interface RequestLimit {
  /** Most requests allowed in one window. */
  readonly limit: number;
  readonly windowMs: number;
}

/**
 * Counts one request against `key` and says whether it's within the limit. One upsert, so two
 * requests at the same moment can't both slip under it. The window restarts once it has passed.
 */
export const consumeRequestLimit = async (
  db: Database,
  key: string,
  { limit, windowMs }: RequestLimit,
  now: Date,
): Promise<boolean> => {
  const windowOpen = new Date(now.getTime() - windowMs);
  const expired = sql`${requestLimits.windowStart} <= ${windowOpen.toISOString()}::timestamptz`;
  const [row] = await db
    .insert(requestLimits)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: requestLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${requestLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then ${now.toISOString()}::timestamptz else ${requestLimits.windowStart} end`,
      },
    })
    .returning({ count: requestLimits.count });
  return (row?.count ?? 1) <= limit;
};
