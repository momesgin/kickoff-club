/** Highest points per correct pick the Create a pool form offers. Shared by the form and the check. */
export const MAX_POINTS = 5;

/** What a pool's scoring depends on, as stored in its rules. */
export interface ScoringRules {
  readonly pickStyle: 'home_away' | 'home_draw_away';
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
export const scoringRules = (rules: ScoringRules): readonly RuleLine[] => [
  { label: 'Correct pick', value: points(rules.pointsPerCorrectPick) },
  {
    label: 'You pick',
    value: rules.pickStyle === 'home_away' ? 'Home or away' : 'Home, draw or away',
  },
  ...(rules.pickStyle === 'home_away'
    ? [{ label: 'A draw', value: 'Counts for the away team' }]
    : []),
  { label: 'Missed pick', value: points(rules.missedPickPoints) },
];
