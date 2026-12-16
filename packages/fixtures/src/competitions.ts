import { PREMIER_LEAGUE_TEAMS } from './teams/premier-league.ts';

import type { TeamDetails } from './teams/team-details.ts';

/** A competition we sync, and how we present it. */
export interface CompetitionConfig {
  /** The provider's code, e.g. `PL`. Also the competition's `external_id`. */
  readonly code: string;
  readonly slug: string;
  readonly name: string;
  /** The name of the league Kickoff Club runs for each season, e.g. `EPL` (#450). */
  readonly shortName?: string;
  /** What one round is called: Matchweek, Round, Gameweek. */
  readonly roundLabel: string;
  readonly teams: Readonly<Record<string, TeamDetails>>;
}

export const COMPETITIONS: Readonly<Record<string, CompetitionConfig>> = {
  PL: {
    code: 'PL',
    slug: 'premier-league',
    name: 'Premier League',
    shortName: 'EPL',
    roundLabel: 'Matchweek',
    teams: PREMIER_LEAGUE_TEAMS,
  },
};
