/** A side of a match: what a player picks, and how a match ends. */
export type Side = 'home' | 'draw' | 'away';

/**
 * How a pool lets players pick.
 *
 * - `home_away`: pick the home or the away team. A draw counts for the away pick.
 * - `home_draw_away`: a draw is a pick of its own.
 */
export type PickStyle = 'home_away' | 'home_draw_away';

/** Where a match is in its life. Mirrors the `match_status` enum in `@kickoff/db`. */
export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

/** The scoring part of a pool's rules. */
export interface ScoringRules {
  readonly pickStyle: PickStyle;
  /** Points for each correct pick. Always more than zero. */
  readonly pointsPerCorrectPick: number;
  /** Points for a match the player didn't pick. Zero unless the pool says otherwise. */
  readonly missedPickPoints: number;
}

/** The final score of a match. */
export interface Score {
  readonly home: number;
  readonly away: number;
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
 * - `correct`, `wrong`, `missed`: the match finished.
 */
export type PickScore =
  | { readonly kind: 'pending'; readonly points: 0 }
  | { readonly kind: 'void'; readonly points: 0 }
  | { readonly kind: 'correct'; readonly points: number }
  | { readonly kind: 'wrong'; readonly points: 0 }
  | { readonly kind: 'missed'; readonly points: number };

/** A player's record over many picks: the numbers a standings row shows. */
export interface ScoreTotals {
  readonly points: number;
  readonly correct: number;
  readonly wrong: number;
  readonly missed: number;
}
