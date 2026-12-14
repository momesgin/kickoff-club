import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { id } from './columns.ts';
import { oauthClients } from './oauth.ts';
import { pools } from './pools.ts';
import { users } from './users.ts';

/**
 * What each connected AI app did for a person (#48): a connect, a disconnect or a tool it called,
 * such as `my_picks`. Shown to the person on Connected apps › Activity, and kept for 90 days.
 */
export const appActivity = pgTable(
  'app_activity',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: 'cascade' }),
    /** `connected`, `disconnected` or the name of the tool the app called. */
    action: text('action').notNull(),
    /** The pool the tool read, if it read one. */
    poolId: uuid('pool_id').references(() => pools.id, { onDelete: 'set null' }),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('app_activity_user_at_idx').on(t.userId, t.at)],
);
