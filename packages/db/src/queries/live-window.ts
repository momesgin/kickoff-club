import { and, between, count, eq, gte, inArray, max, min, notInArray, or } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';

import type { Database } from '../database.ts';

const HOUR = 3_600_000;

/**
 * How long after kickoff a match is polled whatever its status: about 2 hours of football, plus
 * time for a delayed or corrected final score to come through.
 */
export const SETTLE_HOURS = 3;

/** How long a match that never reported full time is still polled, before the season sync. */
export const STUCK_HOURS = 12;

/** The days to ask the fixtures provider about (`YYYY-MM-DD`, both included). */
export interface ScoreWindow {
  readonly from: string;
  readonly to: string;
  /** How many matches are on or just finished. */
  readonly matches: number;
}

/**
 * Whether a competition has matches on right now, and on which days. The live score sync calls
 * this first and only asks the provider when it returns a window, so it spends no API requests on
 * the six days a week without football.
 *
 * A match is on from its kickoff until {@link SETTLE_HOURS} later. One still not finished after
 * that (a late kickoff, or a provider slow to say full time) stays on for up to
 * {@link STUCK_HOURS}. Postponed and cancelled matches are never on.
 */
export const findScoreWindow = async (
  db: Database,
  competitionExternalId: string,
  now: Date,
): Promise<ScoreWindow | null> => {
  const settled = new Date(now.getTime() - SETTLE_HOURS * HOUR);
  const stuck = new Date(now.getTime() - STUCK_HOURS * HOUR);
  const [window] = await db
    .select({
      first: min(matches.kickoffAt),
      last: max(matches.kickoffAt),
      count: count(),
    })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .innerJoin(seasons, eq(seasons.id, rounds.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(
      and(
        eq(competitions.externalId, competitionExternalId),
        notInArray(matches.status, ['postponed', 'cancelled']),
        between(matches.kickoffAt, stuck, now),
        or(gte(matches.kickoffAt, settled), inArray(matches.status, ['scheduled', 'live'])),
      ),
    );
  // An aggregate always returns one row; with no matches on, its first and last are null.
  if (!window?.first || !window.last) return null;
  return { from: day(window.first), to: day(window.last), matches: window.count };
};

const day = (at: Date) => at.toISOString().slice(0, 10);
