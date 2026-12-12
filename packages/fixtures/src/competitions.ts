import { CHAMPIONS_LEAGUE_TEAMS } from './teams/champions-league.ts';
import { PREMIER_LEAGUE_TEAMS } from './teams/premier-league.ts';

import type { TeamDetails } from './teams/team-details.ts';

/**
 * A knockout stage of a cup. Its matches have no round number of their own, so each leg gets one:
 * the first leg is `round`, the second leg `round + 1`.
 */
export interface KnockoutStage {
  /** The provider's stage, e.g. `LAST_16`. */
  readonly stage: string;
  readonly name: string;
  readonly round: number;
  readonly legs: 1 | 2;
}

/** A competition we sync, and how we present it. */
export interface CompetitionConfig {
  /** The provider's code, e.g. `PL`. Also the competition's `external_id`. */
  readonly code: string;
  readonly slug: string;
  readonly name: string;
  /** What one round is called: Matchweek, Round, Gameweek. */
  readonly roundLabel: string;
  readonly teams: Readonly<Record<string, TeamDetails>>;
  /** A cup's knockout stages, after its numbered rounds. Leagues have none. */
  readonly knockout?: readonly KnockoutStage[];
}

export const COMPETITIONS: Readonly<Record<string, CompetitionConfig>> = {
  PL: {
    code: 'PL',
    slug: 'premier-league',
    name: 'Premier League',
    roundLabel: 'Matchweek',
    teams: PREMIER_LEAGUE_TEAMS,
  },
  CL: {
    code: 'CL',
    slug: 'champions-league',
    name: 'Champions League',
    // The league phase has 8 matchdays. The knockout rounds follow, one round per leg.
    roundLabel: 'Matchday',
    teams: CHAMPIONS_LEAGUE_TEAMS,
    knockout: [
      { stage: 'PLAYOFFS', name: 'Knockout play-offs', round: 9, legs: 2 },
      { stage: 'LAST_16', name: 'Round of 16', round: 11, legs: 2 },
      { stage: 'QUARTER_FINALS', name: 'Quarter-finals', round: 13, legs: 2 },
      { stage: 'SEMI_FINALS', name: 'Semi-finals', round: 15, legs: 2 },
      { stage: 'FINAL', name: 'Final', round: 17, legs: 1 },
    ],
  },
};
