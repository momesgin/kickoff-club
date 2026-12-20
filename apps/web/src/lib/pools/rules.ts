import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

/** Highest points per correct pick the Create a pool form offers. Shared by the form and the check. */
export const MAX_POINTS = 5;

/** What a pool's scoring depends on, as stored in its rules. */
export interface ScoringRules {
  readonly pickStyle: 'score' | 'home_away';
  readonly pointsPerCorrectPick: number;
  readonly missedPickPoints: number;
}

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
        { label: 'You pick', value: 'Home or away' },
        { label: 'A draw', value: 'Counts for the away team' },
        { label: 'Missed pick', value: points(rules.missedPickPoints) },
      ];
