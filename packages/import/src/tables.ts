import { nameKey } from './plan.ts';

import type { ImportPlan, Side } from './plan.ts';
import type { Screenshot } from './screenshot.ts';

/** A match of the season with its winner, once it is finished. */
export interface ResultMatch {
  readonly id: string;
  readonly roundNumber: number;
  readonly outcome: Side | null;
}

export interface TableCheckInput {
  /** The same readings the plan was made from, in upload order. Only standings are used here. */
  readonly readings: readonly { readonly screenshot: Screenshot | null }[];
  readonly plan: ImportPlan;
  readonly matches: readonly ResultMatch[];
  /** The first round that counts for the pool: a table counts its games from here. */
  readonly firstRound: number;
}

/** A player whose wins from the imported picks differ from the latest table that has them. */
export interface TableDifference {
  /** The name key, as in the plan. */
  readonly key: string;
  readonly written: string;
  /** The round of the table compared against. */
  readonly round: number;
  readonly tableWins: number;
  readonly pickWins: number;
  /**
   * Rounds where the difference most likely is: since the last table that agreed, and of
   * those, the rounds with picks missing for this player, if there are any.
   */
  readonly rounds: readonly number[];
}

export interface TableCheck {
  /** The latest table's round that could be compared, or null if none could. */
  readonly round: number | null;
  /** Players compared against that table. */
  readonly compared: number;
  readonly differences: readonly TableDifference[];
  /**
   * Rounds with finished games but no picks grid, up to the latest table: until they are added,
   * that table can't be compared.
   */
  readonly missing: readonly number[];
  /** Tables whose round couldn't be found: no round's finished games add up to their W+L. */
  readonly unplaced: number;
}

const mostCommon = (values: readonly number[]): number | undefined => {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
};

/**
 * Compares each player's wins from the imported picks (with the real results) against the
 * league tables in the screenshots (#129). A table's round is the one where the pool's finished
 * games add up to the table's W+L: every finished game is a win or a loss for each player. When
 * a player's wins differ, the earlier tables narrow down where. Picks already made in the app
 * are not counted, so this is for pools that come over with their history. Null when there is
 * no table to compare against.
 */
export const checkTables = ({
  readings,
  plan,
  matches,
  firstRound,
}: TableCheckInput): TableCheck | null => {
  const tables = readings.flatMap(({ screenshot }) =>
    screenshot?.kind === 'standings' && screenshot.standings.length > 0
      ? [screenshot.standings]
      : [],
  );
  if (tables.length === 0) return null;

  // Finished games per round, and the running total from the pool's first round.
  const finished = new Map<number, number>();
  const outcomes = new Map<string, { round: number; outcome: Side }>();
  for (const match of matches) {
    if (match.roundNumber < firstRound || match.outcome === null) continue;
    finished.set(match.roundNumber, (finished.get(match.roundNumber) ?? 0) + 1);
    outcomes.set(match.id, { round: match.roundNumber, outcome: match.outcome });
  }
  const played = [...finished.keys()].sort((a, b) => a - b);
  const totals = new Map<number, number>();
  let running = 0;
  for (const round of played) {
    running += finished.get(round) ?? 0;
    totals.set(round, running);
  }
  const roundFor = (games: number) => played.find((round) => totals.get(round) === games) ?? null;

  // Each table in its round. A later screenshot of the same round wins.
  const byRound = new Map<number, Screenshot['standings']>();
  let unplaced = 0;
  for (const rows of tables) {
    const games = mostCommon(rows.map((row) => row.won + row.lost));
    const round = games === undefined ? null : roundFor(games);
    if (round === null) {
      unplaced += 1;
      continue;
    }
    byRound.set(round, rows);
  }

  const gridRounds = new Set(
    plan.rounds.filter((round) => !round.skipped).map((round) => round.number),
  );
  const missingUpTo = (round: number) =>
    played.filter((number) => number <= round && !gridRounds.has(number));

  // Wins and picks per player and round, from the imported picks.
  const wins = new Map<string, Map<number, number>>();
  const picked = new Map<string, Map<number, number>>();
  const add = (into: Map<string, Map<number, number>>, key: string, round: number) => {
    const rounds = into.get(key) ?? new Map<number, number>();
    rounds.set(round, (rounds.get(round) ?? 0) + 1);
    into.set(key, rounds);
  };
  for (const pick of plan.picks) {
    const result = outcomes.get(pick.matchId);
    if (!result) continue;
    add(picked, pick.name, result.round);
    if (pick.side === result.outcome) add(wins, pick.name, result.round);
  }
  const winsUpTo = (key: string, round: number) =>
    [...(wins.get(key) ?? new Map<number, number>())]
      .filter(([number]) => number <= round)
      .reduce((sum, [, n]) => sum + n, 0);

  const comparable = [...byRound.keys()]
    .filter((round) => missingUpTo(round).length === 0)
    .sort((a, b) => a - b);
  const latest = comparable.at(-1) ?? null;
  const latestTable = [...byRound.keys()].sort((a, b) => a - b).at(-1);
  const missing = latestTable === undefined ? [] : missingUpTo(latestTable);
  if (latest === null) {
    return { round: null, compared: 0, differences: [], missing, unplaced };
  }

  const written = new Map(plan.names.map((name) => [name.key, name.written]));
  const differences: TableDifference[] = [];
  let compared = 0;
  for (const row of byRound.get(latest) ?? []) {
    const key = nameKey(row.name);
    if (!written.has(key)) continue;
    compared += 1;
    const pickWins = winsUpTo(key, latest);
    if (pickWins === row.won) continue;

    // The last earlier table where this player's wins agreed: the difference came after it.
    const agreed = comparable
      .filter((round) => round < latest)
      .filter((round) => {
        const earlier = byRound.get(round)?.find((other) => nameKey(other.name) === key);
        return earlier?.won === winsUpTo(key, round);
      })
      .at(-1);
    const since = played.filter(
      (round) => round <= latest && (agreed === undefined || round > agreed),
    );
    const gaps = since.filter(
      (round) => (picked.get(key)?.get(round) ?? 0) < (finished.get(round) ?? 0),
    );
    differences.push({
      key,
      written: written.get(key) ?? row.name,
      round: latest,
      tableWins: row.won,
      pickWins,
      rounds: gaps.length > 0 ? gaps : since,
    });
  }

  return {
    round: latest,
    compared,
    differences: differences.sort((a, b) => a.written.localeCompare(b.written, 'en-GB')),
    missing,
    unplaced,
  };
};
