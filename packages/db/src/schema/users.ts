import { sql } from 'drizzle-orm';
import { boolean, check, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';

/**
 * When to send the deadline reminder: never, a day before, two hours before, or at the player's
 * own time of day (`reminder_time`, #146).
 */
export const reminderTiming = pgEnum('reminder_timing', [
  'off',
  'day_before',
  'two_hours',
  'custom',
]);

/**
 * People who signed in. Kept to what the app needs: no phone, address or birthday. The column
 * set matches what Better Auth expects; its session and account tables are in `auth.ts`.
 */
export const users = pgTable(
  'users',
  {
    id: id(),
    /** Display name shown to other players. */
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    /** IANA zone such as `Europe/London`, used to show kickoff times and send reminders. */
    timeZone: text('time_zone').notNull().default('UTC'),
    /** Set when the person finishes the first sign-in step (name and time zone). */
    onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
    /** Email the player their picks when they open. Off until the player turns it on (#715). */
    receiptEmails: boolean('receipt_emails').notNull().default(false),
    /** Remind before the deadline, only if the person hasn't picked yet (#33). */
    reminder: reminderTiming('reminder').notNull().default('two_hours'),
    /**
     * With `custom`: the time of day, "HH:MM" in the player's time zone. The reminder goes at the
     * last such time before the deadline. Kept when the player switches back, so it comes back.
     */
    reminderTime: text('reminder_time'),
    /** Email when everyone's picks open at the deadline (#39). Off until the player turns it on (#715). */
    revealAlerts: boolean('reveal_alerts').notNull().default(false),
    /**
     * Whether the season-end email goes to them. No setting changes it any more (#600): it keeps
     * the choice of players who had turned off the old Matchweek recap switch.
     */
    weeklyRecap: boolean('weekly_recap').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check('users_name_length', sql`char_length(${t.name}) between 1 and 30`),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
    check(
      'users_reminder_time_format',
      sql`${t.reminderTime} is null or ${t.reminderTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
  ],
);
