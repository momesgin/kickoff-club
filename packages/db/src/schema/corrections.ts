import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { matches } from './matches.ts';
import { pools } from './pools.ts';
import { users } from './users.ts';

/** What an admin changed: the score, or that the match was postponed or void (cancelled). */
export const correctionKind = pgEnum('correction_kind', ['score', 'postponed', 'void']);

/**
 * An admin's correction of a match result, for their pool only (#44). Scoring and the Results
 * page use it in place of the data feed until the admin chooses "Use data feed again", which
 * deletes the row. Other pools still see the feed.
 */
export const resultCorrections = pgTable(
  'result_corrections',
  {
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    kind: correctionKind('kind').notNull(),
    homeScore: integer('home_score'),
    awayScore: integer('away_score'),
    /** Why, in the admin's words. Shown in the activity log. */
    reason: text('reason').notNull(),
    /** What the feed said when the correction was made, e.g. "1–1"; null if it had no score. */
    feedScore: text('feed_score'),
    correctedBy: uuid('corrected_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.poolId, t.matchId] }),
    check(
      'result_corrections_score_fits_kind',
      sql`(${t.kind} = 'score' and ${t.homeScore} is not null and ${t.awayScore} is not null and ${t.homeScore} >= 0 and ${t.awayScore} >= 0) or (${t.kind} <> 'score' and ${t.homeScore} is null and ${t.awayScore} is null)`,
    ),
    check('result_corrections_reason_length', sql`char_length(${t.reason}) between 1 and 200`),
  ],
);
