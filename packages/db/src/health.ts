import { sql } from 'drizzle-orm';

import type { Database } from './database.ts';

/** Returns true when the database answers a trivial query. Used by health checks. */
export const isDatabaseReachable = async (db: Database): Promise<boolean> => {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
};
