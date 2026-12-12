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
  /**
   * The round (matchweek) number the match belongs to. Postponed matches keep theirs. Null for a
   * cup knockout match, which the sync numbers from its stage.
   */
  readonly round: number | null;
  /** Where in the competition the match is, as the provider names it, e.g. `LAST_16`. */
  readonly stage: string;
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
  readonly homeTeamExternalId: string;
  readonly awayTeamExternalId: string;
  /** Three-letter codes of the teams, for labels such as `ARS v CHE`. */
  readonly homeTeamCode: string;
  readonly awayTeamCode: string;
  /**
   * The latest score: the live score while it is played, the final one once it has finished. For a
   * match that went to extra time, the score after 90 minutes, which is what picks are about.
   */
  readonly score: Score | null;
}

/** One season of a competition: its dates, teams and every match whose two teams are known. */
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
   * Matches whose teams aren't known yet are left out.
   */
  matchesBetween(
    competitionCode: string,
    from: string,
    to: string,
  ): Promise<readonly ProviderMatch[]>;
}
