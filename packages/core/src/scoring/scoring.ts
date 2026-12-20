import type {
  PlayerPick,
  PickScore,
  PickStyle,
  ScoredMatch,
  ScoreTotals,
  Score,
  ScoringRules,
  Side,
  Tap,
} from './types.ts';

/** Points for the exact score in a score league. */
export const EXACT_SCORE_POINTS = 3;

/** Points for the right result (home win, draw or away win) in a score league. */
export const RIGHT_RESULT_POINTS = 1;

/** The most goals a player can type for one team. The web form and the database check use it. */
export const MAX_PICK_GOALS = 20;

/** How a score ends the match: home win, draw or away win. */
export function outcomeOf(score: Score): Side {
  assertScore(score);
  if (score.home > score.away) return 'home';
  if (score.home < score.away) return 'away';
  return 'draw';
}

/**
 * The side that wins under a pick style. A home/away league has no draw tap, so a draw goes to
 * whoever tapped Away.
 */
export function winningSide(style: PickStyle, score: Score): Side {
  const outcome = outcomeOf(score);
  return style === 'home_away' && outcome === 'draw' ? 'away' : outcome;
}

/** The tap a typed score stands for, used to fill an empty tap once: a draw fills Away. */
export function tapForScore(score: Score): Tap {
  return outcomeOf(score) === 'home' ? 'home' : 'away';
}

/** Whether a player may type this score: whole numbers from 0 to `MAX_PICK_GOALS`. */
export function isPickableScore(score: Score): boolean {
  return [score.home, score.away].every(
    (goals) => Number.isInteger(goals) && goals >= 0 && goals <= MAX_PICK_GOALS,
  );
}

/**
 * Scores one player's pick for one match.
 *
 * A score league reads only the score: the exact score earns 3, the right result 1, anything
 * else 0, and no score is missed (0). A home/away league reads only the tap.
 *
 * @param pick the player's pick, or `null` when they didn't pick this match.
 * @throws RangeError when the rules or a score are out of range. Those are bugs upstream, never
 *   something to score as zero.
 */
export function scorePick(
  rules: ScoringRules,
  match: ScoredMatch,
  pick: PlayerPick | null,
): PickScore {
  if (rules.pickStyle === 'home_away') assertRules(rules);

  if (match.status === 'cancelled') return { kind: 'void', points: 0 };
  // A postponed match keeps its picks and scores once it is played and marked finished.
  if (match.status !== 'finished' || match.score === undefined) {
    return { kind: 'pending', points: 0 };
  }

  if (rules.pickStyle === 'score') return scoreTheScore(match.score, pick?.score ?? null);

  const tap = pick?.tap ?? null;
  if (tap === null) return { kind: 'missed', points: rules.missedPickPoints };
  return tap === winningSide('home_away', match.score)
    ? { kind: 'correct', points: rules.pointsPerCorrectPick }
    : { kind: 'wrong', points: 0 };
}

function scoreTheScore(final: Score, picked: Score | null): PickScore {
  if (picked === null) return { kind: 'missed', points: 0 };
  if (!isPickableScore(picked)) {
    throw new RangeError(
      `A picked score must be whole numbers from 0 to ${String(MAX_PICK_GOALS)}.`,
    );
  }
  if (picked.home === final.home && picked.away === final.away) {
    return { kind: 'exact', points: EXACT_SCORE_POINTS };
  }
  return outcomeOf(picked) === outcomeOf(final)
    ? { kind: 'result', points: RIGHT_RESULT_POINTS }
    : { kind: 'wrong', points: 0 };
}

/**
 * Adds up pick scores into a standings row. Pending and void picks count for nothing. An exact
 * score is also a right result, so it counts in `correct` as well as `exact`.
 */
export function totalScores(scores: Iterable<PickScore>): ScoreTotals {
  let points = 0;
  let exact = 0;
  let correct = 0;
  let wrong = 0;
  let missed = 0;
  for (const score of scores) {
    points += score.points;
    if (score.kind === 'exact') exact += 1;
    if (score.kind === 'exact' || score.kind === 'result' || score.kind === 'correct') correct += 1;
    else if (score.kind === 'wrong') wrong += 1;
    else if (score.kind === 'missed') missed += 1;
  }
  return { points, exact, correct, wrong, missed };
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
