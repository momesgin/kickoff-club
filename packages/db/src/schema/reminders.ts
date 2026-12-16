import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';

import { rounds } from './competitions.ts';
import { memberships } from './pools.ts';
import { users } from './users.ts';

/**
 * Deadline reminders already sent: one row per player (user) and round, however many leagues the
 * player is in, since one pick counts in all of them (#448). The primary key is what makes "at
 * most one reminder per player per round" hold, even if two job runs overlap.
 */
export const remindersSent = pgTable(
  'reminders_sent',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roundId] })],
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

/**
 * Reminders an admin or co-admin sent by hand from Manage › Matchweek (#43): one row per player
 * and round, so each player gets at most one such nudge per round, whoever presses Remind. Kept
 * apart from the automatic reminder, so an early nudge doesn't cancel the one before the deadline.
 */
export const manualRemindersSent = pgTable(
  'manual_reminders_sent',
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
 * Season-end recap emails already sent (#411): one row per player, since a membership belongs to
 * one pool and so to one season. Claimed before the send like reminders, so overlapping runs
 * never send twice.
 */
export const seasonEndEmailsSent = pgTable('season_end_emails_sent', {
  membershipId: uuid('membership_id')
    .primaryKey()
    .references(() => memberships.id, { onDelete: 'cascade' }),
  sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
});
