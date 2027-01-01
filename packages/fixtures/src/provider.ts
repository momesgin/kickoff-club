import type { MatchStatus, Score } from '@kickoff/core';

/** A team as the fixtures provider knows it. Colours and our short names are added by the sync. */
export interface ProviderTeam {
  readonly externalId: string;
  readonly name: string;
  readonly shortName: string;
  /** Three-letter code, e.g. `ARS`. */
  readonly code: string;
}

export interface ProviderMatch {
  readonly externalId: string;
  /** The round (matchweek) number the match belongs to. Postponed matches keep theirs. */
  readonly round: number;
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
  readonly homeTeamExternalId: string;
  readonly awayTeamExternalId: string;
  /** Three-letter codes of the teams, for labels such as `ARS v CHE`. */
  readonly homeTeamCode: string;
  readonly awayTeamCode: string;
  /**
   * The teams' full names, when the provider sends them. A live scores source uses its own ids
   * and codes, so its matches are found by kickoff time and these names (#603).
   */
  readonly homeTeamName?: string;
  readonly awayTeamName?: string;
  /** The latest score: the live score while it is played, the final one once it has finished. */
  readonly score: Score | null;
  /** Where the clock is while the match is live; null otherwise or when the provider can't say. */
  readonly clock?: MatchClock | null;
  /** A live match is over by the live scores source, and the provider hasn't confirmed it (#743). */
  readonly ended?: boolean;
  /** The live scores source gave no answer, so this live score may be older than the last one. */
  readonly behind?: boolean;
}

/** A live match's clock. Minute 45 with 2 added minutes is shown as 45+2. */
export interface MatchClock {
  readonly minute: number | null;
  readonly addedMinutes: number | null;
  /** Play is stopped, e.g. at half-time. */
  readonly paused: boolean;
}

/** One season of a competition: its dates, teams and every match. */
export interface ProviderSeason {
  readonly externalId: string;
  /** `YYYY-MM-DD`. */
  readonly startsOn: string;
  readonly endsOn: string;
  readonly teams: readonly ProviderTeam[];
  readonly matches: readonly ProviderMatch[];
}

/**
 * Where fixtures come from. The sync depends on this interface only; each provider is an adapter
 * in `adapters/`, so switching provider is one new folder (ADR 0006).
 */
export interface FixturesProvider {
  /** The current season of a competition, by the provider's competition code (e.g. `PL`). */
  currentSeason(competitionCode: string): Promise<ProviderSeason>;
  /**
   * The matches of a competition that kick off between two dates (`YYYY-MM-DD`, both included),
   * with their latest status and score. One cheap request, for polling while matches are on.
   */
  matchesBetween(
    competitionCode: string,
    from: string,
    to: string,
  ): Promise<readonly ProviderMatch[]>;
}
