import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

import { countsRound } from './start.ts';

import type { LeagueStart } from './start.ts';
import type { ScoringRules } from '@kickoff/core';

/** One line of the rules sheet on My picks (#261), e.g. "Exact score" and "3 points". */
export interface RuleLine {
  readonly label: string;
  readonly value: string;
}

const points = (count: number) => `${String(count)} ${count === 1 ? 'point' : 'points'}`;

/** The one scoring rule of every score league, for the rules sheet on My picks (#491). */
export const scoreRules: readonly RuleLine[] = [
  { label: 'Exact score', value: points(EXACT_SCORE_POINTS) },
  { label: 'Right result', value: points(RIGHT_RESULT_POINTS) },
];

/** "A", "A and B", "A, B and C". */
export const listNames = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

/**
 * Which leagues the round's picks count in (#489), for the rules sheet on My picks: "Your picks
 * count in Brothers. EPL starts with Matchweek 20." (#653)
 */
export const countsInLine = (
  leagues: readonly (LeagueStart & { readonly poolName: string })[],
  roundLabel: string,
  roundNumber: number | undefined,
): string => {
  const counts = (league: LeagueStart) =>
    roundNumber === undefined || countsRound(league, roundNumber);
  const counting = leagues.filter(counts).map((league) => league.poolName);
  const later = leagues.filter((league) => !counts(league));
  return [
    counting.length > 0
      ? `Your picks count in ${listNames(counting)}.`
      : `${roundLabel} ${String(roundNumber)} doesn’t count in your leagues yet.`,
    ...later.map(
      (league) => `${league.poolName} starts with ${roundLabel} ${String(league.startsFromRound)}.`,
    ),
  ].join(' ');
};

/** A home or away league: its name and how it counts. */
export interface HomeAwayLeague extends ScoringRules {
  readonly poolName: string;
}

/**
 * The home or away leagues' scoring as notes under the score rule (#491). Leagues that count the
 * same share one note, so three such leagues read as one line, not three (#546).
 */
export const homeAwayNotes = (leagues: readonly HomeAwayLeague[]): string[] => {
  const groups = new Map<string, string[]>();
  for (const league of leagues) {
    const rule = [
      `A right pick is ${points(league.pointsPerCorrectPick)}.`,
      league.missedPickPoints === 0 ? '' : `A missed pick is ${points(league.missedPickPoints)}.`,
    ]
      .filter(Boolean)
      .join(' ');
    groups.set(rule, [...(groups.get(rule) ?? []), league.poolName]);
  }
  return [...groups].map(
    ([rule, names]) =>
      `${listNames(names)} ${names.length === 1 ? 'reads' : 'read'} Home or Away from your score. Home is the team on the left, and a draw counts as Away. ${rule}`,
  );
};
