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

/**
 * Sealed pick receipts already sent (#419): one row per player and round, claimed before the send
 * like reminders. Picks save one tap at a time, so the receipt goes out once, when every match
 * first has a pick, and not after each save or change.
 */
export const pickReceiptsSent = pgTable(
  'pick_receipts_sent',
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
