import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';

import { timestamps } from './columns.ts';
import { rounds } from './competitions.ts';
import { memberships, pools } from './pools.ts';

/**
 * The pool table as it stood after each round: one row per player and locked round. Written by
 * the reveal job and rewritten whenever a result changes, so it is a cache of what the picks and
 * results say, never the source of truth. Movement and form are read from the rows of earlier
 * rounds.
 */
export const roundStandings = pgTable(
  'round_standings',
  {
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    membershipId: uuid('membership_id')
      .notNull()
      .references(() => memberships.id, { onDelete: 'cascade' }),
    /** Points in this round alone. */
    roundPoints: integer('round_points').notNull(),
    /** Exact scores. Always 0 in a home/away league. */
    exact: integer('exact').notNull().default(0),
    /** Right results, exact scores included, or right taps in a home/away league. */
    correct: integer('correct').notNull(),
    wrong: integer('wrong').notNull(),
    missed: integer('missed').notNull(),
    /** Points from the pool's first round up to and including this one. */
    totalPoints: integer('total_points').notNull(),
    /** Place in the pool after this round. Players on the same points share a place. */
    rank: integer('rank').notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.roundId, t.membershipId] }),
    index('round_standings_pool_round_idx').on(t.poolId, t.roundId),
    index('round_standings_membership_idx').on(t.membershipId),
    check(
      'round_standings_counts_not_negative',
      sql`${t.exact} >= 0 and ${t.correct} >= 0 and ${t.wrong} >= 0 and ${t.missed} >= 0 and ${t.rank} >= 1`,
    ),
  ],
);
