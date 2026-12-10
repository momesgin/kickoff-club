import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';

import { rounds } from './competitions.ts';
import { memberships } from './pools.ts';

/**
 * Deadline reminders already sent: one row per player (membership) and round. The primary key is
 * what makes "at most one reminder per player per round" hold, even if two job runs overlap.
 */
export const remindersSent = pgTable(
  'reminders_sent',
  {
    membershipId: uuid('membership_id')
      .notNull()
      .references(() => memberships.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.membershipId, t.roundId] })],
);

/**
 * "Picks are open" emails already sent (#39): one row per player and round, claimed before the
 * send like reminders, so overlapping reveal runs never send twice.
 */
export const revealEmailsSent = pgTable(
  'reveal_emails_sent',
  {
    membershipId: uuid('membership_id')
      .notNull()
      .references(() => memberships.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.membershipId, t.roundId] })],
);
