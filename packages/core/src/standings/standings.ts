import { scorePick, totalScores } from '../scoring/scoring.ts';

import type { PlayerPick, ScoredMatch, ScoringRules } from '../scoring/types.ts';

/** One match of a round, as standings need it. */
export interface StandingsMatch extends ScoredMatch {
  readonly id: string;
}

/** A locked round whose picks are all revealed. */
export interface StandingsRound {
  readonly id: string;
  readonly matches: readonly StandingsMatch[];
}

export interface StandingsInput {
  readonly rules: ScoringRules;
  /** The pool's counted rounds, in the order they were played. */
  readonly rounds: readonly StandingsRound[];
  /** Membership ids of everyone in the table. */
  readonly players: readonly string[];
  /** Revealed picks, by membership id, then match id. A missing entry is no pick. */
  readonly picks: ReadonlyMap<string, ReadonlyMap<string, PlayerPick>>;
  /**
   * Each player's total before the first of `rounds`: their starting points (#443), or their
   * saved total when the table is worked out from a later round on. A missing entry is 0.
   */
  readonly startTotals?: ReadonlyMap<string, number>;
}

/** One player's line in the table after one round. */
export interface StandingRow {
  readonly roundId: string;
  readonly membershipId: string;
  readonly roundPoints: number;
  /** Exact scores in the round. Always 0 in a home/away league. */
  readonly exact: number;
  /** Right results (exact scores included), or right taps in a home/away league. */
  readonly correct: number;
  readonly wrong: number;
  readonly missed: number;
  /** Points from the first counted round up to and including this one. */
  readonly totalPoints: number;
  /** 1 for the leader. Players on the same total share a place, and the next place is skipped. */
  readonly rank: number;
}

/**
 * The pool table after every round: what each player scored in the round, their running total
 * and their place. Rounds still in play score their finished matches only, so the table moves as
 * results come in.
 */
export function computeStandings(input: StandingsInput): StandingRow[] {
  const totals = new Map(
    input.players.map((player) => [player, input.startTotals?.get(player) ?? 0]),
  );
  const rows: StandingRow[] = [];

  for (const round of input.rounds) {
    const roundRows = input.players.map((membershipId) => {
      const picks = input.picks.get(membershipId);
      const scored = totalScores(
        round.matches.map((match) => scorePick(input.rules, match, picks?.get(match.id) ?? null)),
      );
      const totalPoints = (totals.get(membershipId) ?? 0) + scored.points;
      totals.set(membershipId, totalPoints);
      return {
        roundId: round.id,
        membershipId,
        roundPoints: scored.points,
        exact: scored.exact,
        correct: scored.correct,
        wrong: scored.wrong,
        missed: scored.missed,
        totalPoints,
      };
    });
    const ranks = rankByPoints(roundRows.map((row) => row.totalPoints));
    roundRows.forEach((row, i) => rows.push({ ...row, rank: ranks[i] ?? 1 }));
  }
  return rows;
}

/**
 * Places for a list of totals, in the same order: "standard competition" ranking, so totals of
 * 10, 8, 8 and 5 place 1, 2, 2 and 4.
 */
export function rankByPoints(totals: readonly number[]): number[] {
  // Sorted from the top, a total's place is one more than where it first appears.
  const sorted = [...totals].sort((a, b) => b - a);
  const places = new Map<number, number>();
  sorted.forEach((points, i) => {
    if (!places.has(points)) places.set(points, i + 1);
  });
  return totals.map((points) => places.get(points) ?? 1);
}

/**
 * How many places a player moved since the previous round: positive is up, negative down. Zero
 * in their first round.
 */
export function movement(rank: number, previousRank: number | undefined): number {
  return previousRank === undefined ? 0 : previousRank - rank;
}

const ordinalSuffixes: Readonly<Record<Intl.LDMLPluralRule, string>> = {
  zero: 'th',
  one: 'st',
  two: 'nd',
  few: 'rd',
  many: 'th',
  other: 'th',
};
const ordinals = new Intl.PluralRules('en-GB', { type: 'ordinal' });

/** A place in a table as people say it: "1st", "22nd", and "=2nd" when shared with others. */
export function placeLabel(rank: number, shared = false): string {
  return `${shared ? '=' : ''}${String(rank)}${ordinalSuffixes[ordinals.select(rank)]}`;
}
