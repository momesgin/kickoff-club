import type { Score } from '@kickoff/core';

/**
 * A match as a live scores source sends it. The source has its own ids and team codes, so it is
 * matched to our matches by kickoff time and team names.
 */
export interface LiveScore {
  readonly kickoffAt: Date;
  readonly homeTeamName: string;
  readonly awayTeamName: string;
  readonly score: Score;
}

/**
 * A source of live scores that is faster than the fixtures provider but has no matchweeks or
 * clock, so it only adds scores on top of the provider's matches (#603). Each provider is an
 * adapter in `adapters/` (ADR 0006).
 */
export interface LiveScoresSource {
  /** The matches of a competition being played now, by the provider's competition code. */
  live(competitionCode: string): Promise<readonly LiveScore[]>;
  /** The matches of a competition that have finished, for the minutes before the provider agrees. */
  finished(competitionCode: string): Promise<readonly LiveScore[]>;
}
