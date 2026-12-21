import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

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

/** A home or away league's scoring as one note under the score rule (#491). */
export const homeAwayNote = (poolName: string, rules: ScoringRules): string =>
  [
    `${poolName} reads Home or Away from your score.`,
    `The right one is ${points(rules.pointsPerCorrectPick)}, and a draw counts as Away.`,
    rules.missedPickPoints === 0 ? '' : `A missed pick is ${points(rules.missedPickPoints)}.`,
  ]
    .filter(Boolean)
    .join(' ');
