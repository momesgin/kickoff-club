import type {
  PickScore,
  PickStyle,
  ScoredMatch,
  ScoreTotals,
  Score,
  ScoringRules,
  Side,
} from './types.ts';

const SIDES_BY_STYLE: Readonly<Record<PickStyle, readonly Side[]>> = {
  home_away: ['home', 'away'],
  home_draw_away: ['home', 'draw', 'away'],
};

/** The sides a player can pick under a pick style, in display order. */
export function pickableSides(style: PickStyle): readonly Side[] {
  return SIDES_BY_STYLE[style];
}

/**
 * The sides to offer a player for one pick that counts in all their pools (#445): home, draw and
 * away if any pool has a draw pick, home and away otherwise.
 */
export function sidesToOffer(styles: Iterable<PickStyle>): readonly Side[] {
  for (const style of styles) if (style === 'home_draw_away') return pickableSides(style);
  return pickableSides('home_away');
}

/**
 * How a pool reads a player's pick. One pick counts in every pool (#445), so a draw pick made for
 * a home/draw/away pool reaches home/away pools too. There a draw goes to the away pick, so a draw
 * pick counts as away.
 */
export function readPick(style: PickStyle, side: Side): Side {
  return style === 'home_away' && side === 'draw' ? 'away' : side;
}

/** How a score ends the match: home win, draw or away win. */
export function outcomeOf(score: Score): Side {
  assertScore(score);
  if (score.home > score.away) return 'home';
  if (score.home < score.away) return 'away';
  return 'draw';
}

/**
 * The side that wins a pick under a pick style. In `home_away` there is no draw pick, so a draw
 * goes to whoever picked away.
 */
export function winningSide(style: PickStyle, score: Score): Side {
  const outcome = outcomeOf(score);
  return style === 'home_away' && outcome === 'draw' ? 'away' : outcome;
}

/**
 * Scores one player's pick for one match.
 *
 * @param pick the player's pick, or `null` when they didn't pick this match. A draw pick counts
 *   as away in a home/away pool (see `readPick`).
 * @throws RangeError when the rules or score are out of range. Those are bugs upstream, never
 *   something to score as zero.
 */
export function scorePick(rules: ScoringRules, match: ScoredMatch, pick: Side | null): PickScore {
  assertRules(rules);

  if (match.status === 'cancelled') return { kind: 'void', points: 0 };
  // A postponed match keeps its picks and scores once it is played and marked finished.
  if (match.status !== 'finished' || match.score === undefined) {
    return { kind: 'pending', points: 0 };
  }

  if (pick === null) return { kind: 'missed', points: rules.missedPickPoints };
  return readPick(rules.pickStyle, pick) === winningSide(rules.pickStyle, match.score)
    ? { kind: 'correct', points: rules.pointsPerCorrectPick }
    : { kind: 'wrong', points: 0 };
}

/** Adds up pick scores into a standings row. Pending and void picks count for nothing. */
export function totalScores(scores: Iterable<PickScore>): ScoreTotals {
  let points = 0;
  let correct = 0;
  let wrong = 0;
  let missed = 0;
  for (const score of scores) {
    points += score.points;
    if (score.kind === 'correct') correct += 1;
    else if (score.kind === 'wrong') wrong += 1;
    else if (score.kind === 'missed') missed += 1;
  }
  return { points, correct, wrong, missed };
}

function assertRules(rules: ScoringRules): void {
  if (!Number.isInteger(rules.pointsPerCorrectPick) || rules.pointsPerCorrectPick <= 0) {
    throw new RangeError('Points per correct pick must be a whole number above zero.');
  }
  if (!Number.isInteger(rules.missedPickPoints) || rules.missedPickPoints < 0) {
    throw new RangeError('Points for a missed pick must be a whole number, zero or more.');
  }
}

function assertScore(score: Score): void {
  for (const goals of [score.home, score.away]) {
    if (!Number.isInteger(goals) || goals < 0) {
      throw new RangeError('A score must be whole numbers, zero or more.');
    }
  }
}
