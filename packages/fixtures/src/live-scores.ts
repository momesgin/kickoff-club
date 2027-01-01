import type { Score } from '@kickoff/core';

/**
 * A match as a live scores source sends it. The source has its own ids and team codes, so it is
 * matched to our matches by kickoff time and team names.
 */
export interface LiveScore {
  readonly kickoffAt: Date;
  readonly homeTeamName: string;
  readonly awayTeamName: string;
  /** Null when the source sends none, e.g. just after kickoff. */
  readonly score: Score | null;
}

/**
 * A source of live scores that is faster than the fixtures provider but has no matchweeks or
 * clock, so it only says which of the provider's matches are live or over, and their scores (#603,
 * #737, #743). Each provider is an adapter in `adapters/` (ADR 0006).
 */
export interface LiveScoresSource {
  /** The matches of a competition being played now, by the provider's competition code. */
  live(competitionCode: string): Promise<readonly LiveScore[]>;
  /** The matches of a competition that kicked off on a day (`YYYY-MM-DD`, UTC) and have finished. */
  finished(competitionCode: string, day: string): Promise<readonly LiveScore[]>;
}
