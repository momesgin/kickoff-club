import { sql } from 'drizzle-orm';
import { check, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Fixed-window request counters for the app's own actions, e.g. `submit-picks:<user id>`. Kept in
 * Postgres because serverless functions share no memory, so an in-process counter would reset on
 * every instance. (Better Auth keeps its own sign-in limits in `rate_limits`.)
 */
export const requestLimits = pgTable(
  'request_limits',
  {
    key: text('key').primaryKey(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull(),
  },
  (t) => [check('request_limits_count_positive', sql`${t.count} > 0`)],
);
