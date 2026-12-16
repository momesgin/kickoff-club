import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  unique,
} from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';
import { matches, matchSide } from './matches.ts';
import { memberships } from './pools.ts';

export const pickSource = pgEnum('pick_source', ['app', 'import']);

/**
 * One player's pick for one match. Until the deadline only the timelock ciphertext exists: the
 * plain `side` is filled in when the pick is revealed (ADR 0004), so nobody, admins and database
 * readers included, can see it earlier.
 */
export const picks = pgTable(
  'picks',
  {
    id: id(),
    membershipId: uuid('membership_id')
      .notNull()
      .references(() => memberships.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    /** Timelock-encrypted pick. Null only for imported history, which was never sealed. */
    ciphertext: text('ciphertext'),
    /** The drand round whose randomness opens the ciphertext. */
    drandRound: bigint('drand_round', { mode: 'number' }),
    side: matchSide('side'),
    revealedAt: timestamp('revealed_at', { withTimezone: true }),
    source: pickSource('source').notNull().default('app'),
    ...timestamps,
  },
  (t) => [
    unique('picks_membership_match_unique').on(t.membershipId, t.matchId),
    // A pick is either sealed (ciphertext and drand round) or already in the open.
    check(
      'picks_sealed_or_revealed',
      sql`(${t.ciphertext} is not null and ${t.drandRound} is not null) or ${t.side} is not null`,
    ),
    // The plain side and its reveal time always come together.
    check('picks_side_has_reveal_time', sql`(${t.side} is null) = (${t.revealedAt} is null)`),
    index('picks_match_idx').on(t.matchId),
    // The reveal job's queue: sealed picks, oldest drand round first. Stays small, because picks
    // leave it as they open.
    index('picks_sealed_round_idx')
      .on(t.drandRound, t.id)
      .where(sql`${t.side} is null`),
  ],
);
