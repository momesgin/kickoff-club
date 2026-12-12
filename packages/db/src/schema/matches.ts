import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';
import { rounds } from './competitions.ts';
import { teams } from './teams.ts';

export const matchStatus = pgEnum('match_status', [
  'scheduled',
  'live',
  'finished',
  'postponed',
  'cancelled',
]);

/** The side of a match a player picks, or the outcome of a match. */
export const matchSide = pgEnum('match_side', ['home', 'draw', 'away']);

/**
 * A fixture between two teams. A postponed match keeps its round, so the picks made for it stay
 * attached and count when it is played.
 */
export const matches = pgTable(
  'matches',
  {
    id: id(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'restrict' }),
    homeTeamId: uuid('home_team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'restrict' }),
    awayTeamId: uuid('away_team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'restrict' }),
    kickoffAt: timestamp('kickoff_at', { withTimezone: true }).notNull(),
    status: matchStatus('status').notNull().default('scheduled'),
    externalId: text('external_id').unique(),
    /**
     * The match clock while it's live, from the fixtures provider: the minute, the added minutes
     * of the half ("45+2" is 45 and 2) and whether play is paused (half-time). Null and false
     * when the match isn't live, or the provider didn't say.
     */
    liveMinute: integer('live_minute'),
    liveAddedMinutes: integer('live_added_minutes'),
    livePaused: boolean('live_paused').notNull().default(false),
    /**
     * When the provider first said the second half started (play went from half-time back on),
     * by our clock (#263). The provider sends no minute on our plan, so the second-half minute is
     * counted from here. Null when the match isn't live or we never saw its half-time.
     */
    liveSecondHalfAt: timestamp('live_second_half_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check('matches_teams_differ', sql`${t.homeTeamId} <> ${t.awayTeamId}`),
    index('matches_round_kickoff_idx').on(t.roundId, t.kickoffAt),
    index('matches_kickoff_idx').on(t.kickoffAt),
    index('matches_home_team_idx').on(t.homeTeamId),
    index('matches_away_team_idx').on(t.awayTeamId),
  ],
);

/**
 * The latest score of a match: one row from kickoff, kept up to date by the live score sync. It is
 * the final score once the match's status is `finished`; scoring never reads it before then.
 */
export const results = pgTable(
  'results',
  {
    matchId: uuid('match_id')
      .primaryKey()
      .references(() => matches.id, { onDelete: 'cascade' }),
    homeScore: integer('home_score').notNull(),
    awayScore: integer('away_score').notNull(),
    /** Derived from the score in Postgres, so it can never disagree with it. */
    outcome: matchSide('outcome')
      .notNull()
      .generatedAlwaysAs(
        sql`case when home_score > away_score then 'home'::match_side when home_score < away_score then 'away'::match_side else 'draw'::match_side end`,
      ),
    ...timestamps,
  },
  (t) => [check('results_scores_not_negative', sql`${t.homeScore} >= 0 and ${t.awayScore} >= 0`)],
);
