import { index, jsonb, pgEnum, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

import { id } from './columns.ts';
import { pools } from './pools.ts';
import { users } from './users.ts';

/** What an admin did. The details of each kind are in `ActivityDetails` (queries/activity.ts). */
export const activityKind = pgEnum('activity_kind', [
  'reminder_sent',
  'request_answered',
  'member_removed',
  'placeholder_deleted',
  'co_admin_changed',
  'admin_handed_over',
  'placeholder_merged',
  'placeholder_renamed',
  'pool_renamed',
  'prize_note_changed',
  'pool_logo_changed',
  'team_logos_changed',
  'import_saved',
  'imported_picks_removed',
  'starting_points_set',
  'placeholder_added',
]);

/**
 * The pool's activity log (#44): every admin action, in the open. Names are kept as they were at
 * the time, so a line still reads right after a player leaves or is renamed.
 */
export const poolActivity = pgTable(
  'pool_activity',
  {
    id: id(),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    /** Who did it. Kept as null if their account is deleted; the line then says "An admin". */
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    kind: activityKind('kind').notNull(),
    details: jsonb('details').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('pool_activity_pool_created_idx').on(t.poolId, t.createdAt)],
);
