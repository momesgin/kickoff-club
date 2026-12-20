/** How a match ends: home win, draw or away win. */
export type Side = 'home' | 'draw' | 'away';

/** The Home or Away tap. There is no draw tap: in a home/away league a draw counts as Away. */
export type Tap = 'home' | 'away';

/**
 * How a league scores picks.
 *
 * - `score`: players type the score. 3 points for the exact score, 1 for the right result.
 * - `home_away`: players tap Home or Away, and a draw counts for Away. Only the friends' league
 *   that started before score picks uses it, until its season ends.
 */
export type PickStyle = 'score' | 'home_away';

/** Where a match is in its life. Mirrors the `match_status` enum in `@kickoff/db`. */
export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

/** The scoring part of a league's rules. */
export interface ScoringRules {
  readonly pickStyle: PickStyle;
  /** Points for each correct tap in a home/away league. Always more than zero. Score leagues ignore it. */
  readonly pointsPerCorrectPick: number;
  /** Points for a match the player didn't pick in a home/away league. Score leagues ignore it. */
  readonly missedPickPoints: number;
}

/** The score of a match: the final one, or the one a player typed. */
export interface Score {
  readonly home: number;
  readonly away: number;
}

/**
 * A player's pick for one match. The tap and the score are separate: home/away leagues read only
 * the tap, score leagues read only the score.
 */
export interface PlayerPick {
  readonly tap: Tap | null;
  readonly score: Score | null;
}

/** One match as scoring needs it. A postponed match keeps its picks until it is played. */
export interface ScoredMatch {
  readonly status: MatchStatus;
  /** The final score, once the match has finished. */
  readonly score?: Score | undefined;
}

/**
 * What one pick earned.
 *
 * - `pending`: not played yet (scheduled, live or postponed), or the score isn't in yet.
 * - `void`: the match was cancelled, so it scores nothing for anyone.
 * - `exact`, `result`: a score league's exact score (3) and right result (1).
 * - `correct`: a right tap in a home/away league.
 * - `wrong`, `missed`: the match finished.
 */
export type PickScore =
  | { readonly kind: 'pending'; readonly points: 0 }
  | { readonly kind: 'void'; readonly points: 0 }
  | { readonly kind: 'exact'; readonly points: number }
  | { readonly kind: 'result'; readonly points: number }
  | { readonly kind: 'correct'; readonly points: number }
  | { readonly kind: 'wrong'; readonly points: 0 }
  | { readonly kind: 'missed'; readonly points: number };

/** A player's record over many picks: the numbers a standings row shows. */
export interface ScoreTotals {
  readonly points: number;
  /** Exact scores. Always 0 in a home/away league. */
  readonly exact: number;
  /** Right results, exact scores included, or right taps in a home/away league. */
  readonly correct: number;
  readonly wrong: number;
  readonly missed: number;
}
