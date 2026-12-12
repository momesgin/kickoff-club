import { formatKickoff } from '@kickoff/core';
import { kitsClash } from '@kickoff/ui';

import type { MatchStatus } from '@kickoff/core';

/** A team as the database gives it. */
interface TeamRow {
  readonly shortName: string;
  readonly mainColour: string;
  readonly backupColour: string;
  /** The pool's logo for the team, when its admin uploaded one (#211). */
  readonly logo?: string;
}

interface PickableTeam {
  readonly name: string;
  readonly colour: string;
  readonly logo?: string;
}

/** A match as the picks page needs it: plain data, so it can cross to the client component. */
export interface PickableMatch {
  readonly id: string;
  readonly home: PickableTeam;
  readonly away: PickableTeam;
  /** Postponed and cancelled matches show but can't be picked. */
  readonly pickable: boolean;
  readonly status: MatchStatus;
}

export interface KickoffGroup {
  /** "Sat 13 Dec · 12:30", in the player's time zone. */
  readonly label: string;
  readonly matches: readonly PickableMatch[];
}

/**
 * The shirts' colours: home keeps its kit, away switches to its backup when the two main colours
 * are too close to tell apart, like on the pitch.
 */
export const shirtColours = (home: TeamRow, away: TeamRow) => ({
  home: home.mainColour,
  away: kitsClash(home.mainColour, away.mainColour) ? away.backupColour : away.mainColour,
});

/** The team's logo as a prop, or nothing, so teams without one keep their shirts. */
export const logoOf = (team: { readonly logo?: string }): { logo?: string } =>
  team.logo === undefined ? {} : { logo: team.logo };

/**
 * Groups a round's matches under one heading per kickoff time, in kickoff order. Matches that
 * kick off together keep the order they came in (the query sorts them by home team).
 */
export const groupByKickoff = (
  matches: readonly {
    id: string;
    kickoffAt: Date;
    status: MatchStatus;
    home: TeamRow;
    away: TeamRow;
  }[],
  timeZone: string,
): KickoffGroup[] => {
  const groups = new Map<string, { at: number; matches: PickableMatch[] }>();
  for (const match of [...matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())) {
    const label = formatKickoff(match.kickoffAt, timeZone).replace(', ', ' · ');
    const group = groups.get(label) ?? { at: match.kickoffAt.getTime(), matches: [] };
    const colours = shirtColours(match.home, match.away);
    group.matches.push({
      id: match.id,
      home: { name: match.home.shortName, colour: colours.home, ...logoOf(match.home) },
      away: { name: match.away.shortName, colour: colours.away, ...logoOf(match.away) },
      pickable: match.status === 'scheduled',
      status: match.status,
    });
    groups.set(label, group);
  }
  return [...groups].map(([label, group]) => ({ label, matches: group.matches }));
};
