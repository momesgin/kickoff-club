import { movement } from '@kickoff/core';

import type { RoundSummary } from '../results/view.ts';
import type { PickStyle } from '@kickoff/core';

/** A bigger league shows this many players and counts the rest. */
export const RECAP_ROWS = 10;
/** Up to this many players who share the round are named; more are counted. */
export const RECAP_WINNERS = 3;

/** Everything the recap picture says (#599), ready to draw. */
export interface RecapPicture {
  readonly league: string;
  /** "Matchweek 17". */
  readonly round: string;
  /** "Round winner", or "Round winners" when it is shared. */
  readonly winnerLabel: string;
  /** Shown on one line, "Sara & Jo", or "5 players" when too many share it to name. */
  readonly winners: readonly string[];
  /** "14 points", or "14 points each". */
  readonly points: string;
  /** "4 exact scores · 2 right results", for one winner. */
  readonly detail?: string;
  readonly rows: readonly RecapRow[];
  /** "and 14 more players". */
  readonly more?: string;
}

export interface RecapRow {
  /** "1", or "=4" when shared. */
  readonly place: string;
  /** Places moved since the round before. None in the league's first round. */
  readonly change?: number;
  readonly name: string;
  /** "+14": points in this round. */
  readonly roundPoints: string;
  readonly total: string;
  readonly winner: boolean;
}

interface NamedRow {
  readonly membershipId: string;
  readonly name: string | null;
  readonly placeholderName: string | null;
  readonly roundPoints: number;
}

export interface RecapInput {
  readonly league: string;
  readonly round: string;
  readonly pickStyle: PickStyle;
  /** The top of the round's own leaderboard: at least `RECAP_WINNERS` rows, when there are. */
  readonly board: readonly (NamedRow & {
    readonly correct: number;
    readonly exact: number;
    readonly roundRank: number;
    readonly tiedWith: number;
  })[];
  /** The top of the season table after the round. */
  readonly table: readonly (NamedRow & {
    readonly totalPoints: number;
    readonly rank: number;
    readonly tiedWith: number;
    /** How many players the whole table has. */
    readonly players: number;
  })[];
  /** Ranks after the round before, by membership id. Leave out in the league's first round. */
  readonly previousRanks?: ReadonlyMap<string, number>;
  /** The round's finished matches, the "of 10" in "9 of 10 right". */
  readonly counted: number;
}

const nameOf = (row: NamedRow) => row.name ?? row.placeholderName ?? 'A player';
const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;
/** "+8", "0" or "−2", with a real minus sign. */
const signed = (n: number) => (n > 0 ? `+${String(n)}` : n < 0 ? `\u2212${String(-n)}` : '0');

/**
 * The round to share, once it is finished: the latest one past its deadline, and only when the
 * league's table goes up to it. So it is never one with sealed picks, and it goes away when the
 * next round locks.
 */
export const recapRound = (
  rounds: readonly RoundSummary[],
  scored: readonly { readonly roundId: string }[],
): RoundSummary | undefined => {
  const latest = rounds.findLast((round) => round.state !== 'sealed');
  return latest?.state === 'final' && scored.at(-1)?.roundId === latest.id ? latest : undefined;
};

export const recapPicture = (input: RecapInput): RecapPicture | undefined => {
  const winners = input.board.filter((row) => row.roundRank === 1);
  const [first] = winners;
  if (first === undefined) return undefined;
  const shared = first.tiedWith > 1;
  const points = count(first.roundPoints, 'point', 'points');
  const right = first.correct - first.exact;
  const detail =
    input.pickStyle === 'score'
      ? [
          first.exact > 0 && count(first.exact, 'exact score', 'exact scores'),
          right > 0 && count(right, 'right result', 'right results'),
        ]
          .filter((part) => part !== false)
          .join(' · ')
      : `${String(first.correct)} of ${String(input.counted)} right`;
  const rest = (input.table[0]?.players ?? 0) - input.table.length;

  return {
    league: input.league,
    round: input.round,
    winnerLabel: shared ? 'Round winners' : 'Round winner',
    winners:
      first.tiedWith > RECAP_WINNERS
        ? [`${String(first.tiedWith)} players`]
        : winners.map((row) => nameOf(row)),
    points: shared ? `${points} each` : points,
    ...(!shared && detail !== '' && { detail }),
    rows: input.table.map((row) => ({
      place: `${row.tiedWith > 1 ? '=' : ''}${String(row.rank)}`,
      ...(input.previousRanks && {
        change: movement(row.rank, input.previousRanks.get(row.membershipId)),
      }),
      name: nameOf(row),
      roundPoints: signed(row.roundPoints),
      total: String(row.totalPoints),
      winner: row.roundPoints === first.roundPoints,
    })),
    ...(rest > 0 && { more: `and ${count(rest, 'more player', 'more players')}` }),
  };
};

/** What the picture says, for someone who can't see it. */
export const recapAlt = (picture: RecapPicture): string =>
  [
    `${picture.league}, ${picture.round}.`,
    `${picture.winnerLabel}: ${picture.winners.join(' & ')}, ${picture.points}.`,
    `Table: ${picture.rows.map((row) => `${row.place} ${row.name} ${row.total}`).join(', ')}${picture.more ? `, ${picture.more}` : ''}.`,
  ].join(' ');
