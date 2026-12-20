import type { MatchStatus, PickStyle } from '../scoring/types.ts';

/** One round of a season, as the season-end check needs it. */
export interface SeasonEndRound {
  /** When picks locked; null while the round is still open or has never locked. */
  readonly lockedAt: Date | null;
  readonly matches: readonly { readonly status: MatchStatus }[];
}

// A postponed match will still be played, so it keeps the season open.
const STILL_TO_PLAY: ReadonlySet<MatchStatus> = new Set(['scheduled', 'live', 'postponed']);

/**
 * Whether a season is over: it has matches, none is still to be played, and every round with a
 * match that was played has locked. Not the season's end date: a postponed match can be played
 * after it.
 */
export function isSeasonOver(rounds: readonly SeasonEndRound[]): boolean {
  let played = false;
  for (const round of rounds) {
    if (round.matches.some((match) => STILL_TO_PLAY.has(match.status))) return false;
    const finished = round.matches.some((match) => match.status === 'finished');
    if (finished && round.lockedAt === null) return false;
    played ||= finished;
  }
  return played;
}

/** One player's line on the pool's table after one round. */
export interface RecapRow {
  readonly roundNumber: number;
  readonly membershipId: string;
  /** The player's name, or the name an import gave them. */
  readonly name: string;
  readonly rank: number;
  readonly totalPoints: number;
  readonly correct: number;
  /** Exact scores, also counted in `correct`. */
  readonly exact: number;
  readonly wrong: number;
  readonly missed: number;
}

/** Where one player ended. */
export interface RecapStanding {
  readonly rank: number;
  /** Another player on the last table had the same place. */
  readonly shared: boolean;
  readonly points: number;
  readonly correct: number;
  /** Exact scores, also counted in `correct`. Null in a league that reads taps. */
  readonly exact: number | null;
  /** Every pick that counted: correct, wrong and missed. */
  readonly picks: number;
  readonly rounds: number;
}

export interface PoolRecap {
  /** Players on the last table. */
  readonly tableSize: number;
  /** First place on the last table, more than one name when shared. Null before any table. */
  readonly leaders: { readonly names: readonly string[]; readonly points: number } | null;
  /** Each player's last line and totals, by membership id. Missing for a player with no line. */
  readonly standings: ReadonlyMap<string, RecapStanding>;
}

/**
 * How a pool's season stands from its table rows (every round): who is first on the last table
 * and, for each player, their place there and their picks over the rounds they played.
 */
export function poolRecap(rows: readonly RecapRow[], pickStyle: PickStyle): PoolRecap {
  const lastRound = Math.max(...rows.map((row) => row.roundNumber));
  const lastTable = rows.filter((row) => row.roundNumber === lastRound);
  const rankCounts = new Map<number, number>();
  for (const row of lastTable) rankCounts.set(row.rank, (rankCounts.get(row.rank) ?? 0) + 1);

  const byPlayer = new Map<string, RecapRow[]>();
  for (const row of rows)
    byPlayer.set(row.membershipId, [...(byPlayer.get(row.membershipId) ?? []), row]);

  const standings = new Map<string, RecapStanding>();
  for (const [membershipId, mine] of byPlayer) {
    const last = mine.reduce((a, b) => (b.roundNumber > a.roundNumber ? b : a));
    standings.set(membershipId, {
      rank: last.rank,
      shared: last.roundNumber === lastRound && (rankCounts.get(last.rank) ?? 0) > 1,
      points: last.totalPoints,
      correct: mine.reduce((sum, row) => sum + row.correct, 0),
      exact: pickStyle === 'score' ? mine.reduce((sum, row) => sum + row.exact, 0) : null,
      picks: mine.reduce((sum, row) => sum + row.correct + row.wrong + row.missed, 0),
      rounds: mine.length,
    });
  }

  const firsts = lastTable.filter((row) => row.rank === 1);
  return {
    tableSize: lastTable.length,
    leaders:
      firsts.length === 0
        ? null
        : {
            names: firsts.map((row) => row.name).sort((a, b) => a.localeCompare(b, 'en-GB')),
            points: firsts[0]?.totalPoints ?? 0,
          },
    standings,
  };
}
