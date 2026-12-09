import { sql } from 'drizzle-orm';
import { boolean, check, pgTable, text } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';

/**
 * People who signed in. Kept to what the app needs: no phone, address or birthday. The column
 * set matches what Better Auth expects (#9), which adds its session and account tables there.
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
    ...timestamps,
  },
  (t) => [
    check('users_name_length', sql`char_length(${t.name}) between 1 and 30`),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);
