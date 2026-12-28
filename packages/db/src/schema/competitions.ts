import { sql } from 'drizzle-orm';
import { check, date, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';

/** A tournament or league, such as the Premier League. Generic so other competitions fit later. */
export const competitions = pgTable('competitions', {
  id: id(),
  /** Stable name for URLs and code, e.g. `premier-league`. */
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  /**
   * A short name, e.g. `EPL` for the Premier League (#450). The league that Kickoff Club runs for
   * each season takes this name, and no other league may use it. Null for a competition with no
   * such league.
   */
  shortName: text('short_name').unique(),
  /** What one round is called in this competition: Matchweek, Round, Gameweek. */
  roundLabel: text('round_label').notNull().default('Round'),
  /** The fixtures provider's code for this competition, e.g. `PL` on football-data.org. */
  externalId: text('external_id').unique(),
  ...timestamps,
});

/** One edition of a competition, e.g. Premier League 2026/27. */
export const seasons = pgTable(
  'seasons',
  {
    id: id(),
    competitionId: uuid('competition_id')
      .notNull()
      .references(() => competitions.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    externalId: text('external_id').unique(),
    ...timestamps,
  },
  (t) => [
    unique('seasons_competition_name_unique').on(t.competitionId, t.name),
    check('seasons_dates_ordered', sql`${t.startsOn} <= ${t.endsOn}`),
  ],
);

/**
 * A set of matches picked together, e.g. Matchweek 14. The pick deadline is derived from its
 * matches (first kickoff) and `closes_by` until the round locks; then the reveal job records it in `locked_at`, so
 * a later postponement can't move the deadline and reopen picks that are already revealed.
 */
export const rounds = pgTable(
  'rounds',
  {
    id: id(),
    seasonId: uuid('season_id')
      .notNull()
      .references(() => seasons.id, { onDelete: 'restrict' }),
    number: integer('number').notNull(),
    /** When picks locked: the deadline, recorded by the reveal job once it has passed. */
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    /**
     * The earliest deadline a pick of this round was sealed to (#641), set with the first saved
     * pick. It only ever moves earlier, also when picks are cleared: backups still hold them.
     */
    closesBy: timestamp('closes_by', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    unique('rounds_season_number_unique').on(t.seasonId, t.number),
    check('rounds_number_positive', sql`${t.number} > 0`),
  ],
);
