import { sql } from 'drizzle-orm';
import { boolean, check, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';

/** When to send the deadline reminder: never, a day before, or two hours before. */
export const reminderTiming = pgEnum('reminder_timing', ['off', 'day_before', 'two_hours']);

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
    /** Email a receipt when picks are submitted. On by default; turned off in Settings. */
    receiptEmails: boolean('receipt_emails').notNull().default(true),
    /** Remind before the deadline, only if the person hasn't picked yet (#33). */
    reminder: reminderTiming('reminder').notNull().default('two_hours'),
    /** Email when everyone's picks open at the deadline (#39). */
    revealAlerts: boolean('reveal_alerts').notNull().default(true),
    /** The weekly recap Claude writes after the round's last game (#49). */
    weeklyRecap: boolean('weekly_recap').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check('users_name_length', sql`char_length(${t.name}) between 1 and 30`),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);
