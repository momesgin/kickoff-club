import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  unique,
} from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';
import { matches, matchSide } from './matches.ts';
import { users } from './users.ts';

/**
 * One player's pick for one match, in two parts that are saved, sealed and opened one by one:
 *
 * - the tap, Home or Away, which only a home/away league reads (the friends' league until its
 *   season ends), and
 * - the score, which every score league reads.
 *
 * Until the deadline only a part's timelock ciphertext exists: its plain value is filled in when
 * it is revealed (ADR 0004), so nobody, admins and database readers included, can see it earlier.
 * Each part is empty, sealed or open. The parts are sealed apart so that changing one, say on a
 * phone that doesn't know the other, never touches the other.
 *
 * A pick belongs to the player, not to a league: it counts in every league they are in (#445).
 * Leaving or being removed from a league keeps the pick; deleting the account removes it.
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
    /** The tap, timelock-encrypted. */
    sideCiphertext: text('side_ciphertext'),
    /** The drand round whose randomness opens the tap. */
    sideDrandRound: bigint('side_drand_round', { mode: 'number' }),
    /** The tap once revealed: home or away, never draw. */
    side: matchSide('side'),
    sideRevealedAt: timestamp('side_revealed_at', { withTimezone: true }),
    /** The score, timelock-encrypted. */
    scoreCiphertext: text('score_ciphertext'),
    /** The drand round whose randomness opens the score. */
    scoreDrandRound: bigint('score_drand_round', { mode: 'number' }),
    /** The score once revealed. */
    homeGoals: integer('home_goals'),
    awayGoals: integer('away_goals'),
    scoreRevealedAt: timestamp('score_revealed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    unique('picks_user_match_unique').on(t.userId, t.matchId),
    // A row holds at least one part, sealed or open.
    check(
      'picks_has_a_part',
      sql`${t.sideCiphertext} is not null or ${t.side} is not null or ${t.scoreCiphertext} is not null or ${t.homeGoals} is not null`,
    ),
    // A sealed part has both its ciphertext and its drand round.
    check(
      'picks_side_sealed_together',
      sql`(${t.sideCiphertext} is null) = (${t.sideDrandRound} is null)`,
    ),
    check(
      'picks_score_sealed_together',
      sql`(${t.scoreCiphertext} is null) = (${t.scoreDrandRound} is null)`,
    ),
    // An open part's value and its reveal time always come together.
    check('picks_side_has_reveal_time', sql`(${t.side} is null) = (${t.sideRevealedAt} is null)`),
    check(
      'picks_score_has_reveal_time',
      sql`(${t.homeGoals} is null) = (${t.awayGoals} is null) and (${t.homeGoals} is null) = (${t.scoreRevealedAt} is null)`,
    ),
    // There is no Draw tap: in a home/away league a draw counts for Away.
    check('picks_side_home_or_away', sql`${t.side} is null or ${t.side} <> 'draw'`),
    // MAX_PICK_GOALS in @kickoff/core.
    check(
      'picks_goals_range',
      sql`(${t.homeGoals} is null or ${t.homeGoals} between 0 and 20) and (${t.awayGoals} is null or ${t.awayGoals} between 0 and 20)`,
    ),
    index('picks_match_idx').on(t.matchId),
    // The reveal job's queues: sealed parts, oldest drand round first. They stay small, because
    // parts leave them as they open.
    index('picks_sealed_side_round_idx')
      .on(t.sideDrandRound, t.id)
      .where(sql`${t.side} is null and ${t.sideCiphertext} is not null`),
    index('picks_sealed_score_round_idx')
      .on(t.scoreDrandRound, t.id)
      .where(sql`${t.homeGoals} is null and ${t.scoreCiphertext} is not null`),
  ],
);
