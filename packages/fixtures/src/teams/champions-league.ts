import { PREMIER_LEAGUE_TEAMS } from './premier-league.ts';

import type { TeamDetails } from './team-details.ts';

/**
 * Champions League teams by football-data.org's three-letter code. English clubs use the same
 * codes as in the Premier League, so they share those details. Clubs from other leagues show in
 * neutral colours until their codes are added here: each sync's summary lists the ones missing.
 */
export const CHAMPIONS_LEAGUE_TEAMS: Readonly<Record<string, TeamDetails>> = {
  ...PREMIER_LEAGUE_TEAMS,
};
