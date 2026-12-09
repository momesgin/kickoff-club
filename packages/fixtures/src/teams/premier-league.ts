import type { TeamDetails } from './team-details.ts';

const team = (
  name: string,
  shortName: string,
  mainColour: string,
  backupColour: string,
): TeamDetails => ({ name, shortName, mainColour, backupColour });

/**
 * Premier League teams by football-data.org's three-letter code. The 2026/27 clubs, plus the
 * three relegated in 2026 so last season's matches still have colours. Short names match the
 * designs.
 */
export const PREMIER_LEAGUE_TEAMS: Readonly<Record<string, TeamDetails>> = {
  ARS: team('Arsenal', 'Arsenal', '#DB0007', '#FFFFFF'),
  AVL: team('Aston Villa', 'Aston Villa', '#670E36', '#95BFE5'),
  BOU: team('Bournemouth', 'Bournemouth', '#DA291C', '#000000'),
  BRE: team('Brentford', 'Brentford', '#E30613', '#FFFFFF'),
  BHA: team('Brighton & Hove Albion', 'Brighton', '#0057B8', '#FFFFFF'),
  CHE: team('Chelsea', 'Chelsea', '#034694', '#FFFFFF'),
  COV: team('Coventry City', 'Coventry', '#59CBE8', '#FFFFFF'),
  CRY: team('Crystal Palace', 'Crystal Palace', '#1B458F', '#C4122E'),
  EVE: team('Everton', 'Everton', '#003399', '#FFFFFF'),
  FUL: team('Fulham', 'Fulham', '#FFFFFF', '#000000'),
  HUL: team('Hull City', 'Hull', '#F5A12D', '#000000'),
  IPS: team('Ipswich Town', 'Ipswich', '#0044A9', '#FFFFFF'),
  LEE: team('Leeds United', 'Leeds', '#FFFFFF', '#1D428A'),
  LIV: team('Liverpool', 'Liverpool', '#C8102E', '#FFFFFF'),
  MCI: team('Manchester City', 'Man City', '#6CABDD', '#1C2C5B'),
  MUN: team('Manchester United', 'Man Utd', '#DA291C', '#FFFFFF'),
  NEW: team('Newcastle United', 'Newcastle', '#241F20', '#FFFFFF'),
  NOT: team('Nottingham Forest', 'Nottm Forest', '#DD0000', '#FFFFFF'),
  SUN: team('Sunderland', 'Sunderland', '#EB172B', '#FFFFFF'),
  TOT: team('Tottenham Hotspur', 'Spurs', '#FFFFFF', '#132257'),
  // Relegated in 2026.
  BUR: team('Burnley', 'Burnley', '#6C1D45', '#99D6EA'),
  WHU: team('West Ham United', 'West Ham', '#7A263A', '#1BB1E7'),
  WOL: team('Wolverhampton Wanderers', 'Wolves', '#FDB913', '#231F20'),
};
