import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

import type { ScoringRules } from '@kickoff/core';

/** One line of the rules sheet on My picks (#261), e.g. "Correct pick" and "1 point". */
export interface RuleLine {
  readonly label: string;
  readonly value: string;
}

const points = (count: number) => `${String(count)} ${count === 1 ? 'point' : 'points'}`;

/** The pool's scoring as short lines, for the rules sheet on My picks (#261). */
export const scoringRules = (rules: ScoringRules): readonly RuleLine[] =>
  rules.pickStyle === 'score'
    ? [
        { label: 'You pick', value: 'The score' },
        { label: 'Exact score', value: points(EXACT_SCORE_POINTS) },
        { label: 'Right result', value: points(RIGHT_RESULT_POINTS) },
        { label: 'Missed pick', value: points(0) },
      ]
    : [
        { label: 'Correct pick', value: points(rules.pointsPerCorrectPick) },
        { label: 'You pick', value: 'The score, read as home or away' },
        { label: 'A draw', value: 'Counts for the away team' },
        { label: 'Missed pick', value: points(rules.missedPickPoints) },
      ];
