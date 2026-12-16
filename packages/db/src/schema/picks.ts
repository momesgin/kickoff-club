import { sql } from 'drizzle-orm';
import { bigint, check, index, pgTable, text, timestamp, uuid, unique } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';
import { matches, matchSide } from './matches.ts';
import { users } from './users.ts';

/**
 * One player's pick for one match. Until the deadline only the timelock ciphertext exists: the
 * plain `side` is filled in when the pick is revealed (ADR 0004), so nobody, admins and database
 * readers included, can see it earlier.
 *
 * A pick belongs to the player, not to a pool: it counts in every pool they are in (#445). A
 * home/away pool reads a draw pick as away. Leaving or being removed from a pool keeps the pick;
 * deleting the account removes it.
 */
export const picks = pgTable(
  'picks',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    /** Timelock-encrypted pick. Every pick made in the app has one. */
    ciphertext: text('ciphertext'),
    /** The drand round whose randomness opens the ciphertext. */
    drandRound: bigint('drand_round', { mode: 'number' }),
    side: matchSide('side'),
    revealedAt: timestamp('revealed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    unique('picks_user_match_unique').on(t.userId, t.matchId),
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
