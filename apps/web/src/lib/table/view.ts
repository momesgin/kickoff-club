import { movement } from '@kickoff/core';

import type { RoundSummary } from '../results/view.ts';
import type { StandingRow } from '@kickoff/ui';

/** One player's row in the latest round's table, as the database gives it (#449). */
export interface TableRowInput {
  readonly membershipId: string;
  readonly name: string | null;
  readonly placeholderName: string | null;
  readonly roundPoints: number;
  readonly totalPoints: number;
  readonly rank: number;
  /** How many players share the rank, over the whole table. */
  readonly tiedWith: number;
  /** The leader's total, for the gap. */
  readonly leaderPoints: number;
  /** Exact scores so far (#469). */
  readonly seasonExact?: number;
  /** Right results so far, exact scores included. */
  readonly seasonCorrect?: number;
}

/** A round the table has rows for, oldest first. */
export interface ScoredRoundInput {
  readonly roundId: string;
  readonly roundNumber: number;
  /** When the reveal job last rewrote it. */
  readonly updatedAt: Date;
}

/** A shown player's points and rank in one earlier round, for movement and form. */
export interface HistoryInput {
  readonly roundId: string;
  readonly membershipId: string;
  readonly roundPoints: number;
  readonly rank: number;
}

const FORM_ROUNDS = 5;

const nameOf = (row: { readonly name: string | null; readonly placeholderName: string | null }) =>
  row.name ?? row.placeholderName ?? 'A player';

/** The rounds the form bars cover (the last five), which include the round before for movement. */
export const formRounds = (scored: readonly ScoredRoundInput[]): string[] =>
  scored.slice(-FORM_ROUNDS).map((round) => round.roundId);

export interface SeasonTableView {
  /** The latest round in the table; undefined before the first round is scored. */
  readonly latest?: {
    readonly number: number;
    /** Still being played: the table includes it "so far". */
    readonly live: boolean;
    /** When the reveal job last rewrote it. */
    readonly updatedAt: Date;
  };
  readonly rows: readonly StandingRow[];
  /** The viewer and the players either side of them, when the viewer is not on this page. */
  readonly aroundYou: readonly StandingRow[];
}

/**
 * The season table after the latest scored round, one page of it (#449): place (ties shared),
 * places moved since the round before, points in each of the last five rounds, this round's
 * points and the gap to the leader. Rows come in table order; `history` only needs the shown
 * players' rows in the form rounds.
 */
export const seasonTable = ({
  scored,
  rows,
  aroundYou = [],
  history,
  rounds,
  you,
}: {
  scored: readonly ScoredRoundInput[];
  rows: readonly TableRowInput[];
  aroundYou?: readonly TableRowInput[];
  history: readonly HistoryInput[];
  rounds: readonly RoundSummary[];
  you: string;
}): SeasonTableView => {
  const latest = scored.at(-1);
  if (latest === undefined) return { rows: [], aroundYou: [] };

  const previous = scored.at(-2);
  const previousRank = new Map(
    history
      .filter((row) => row.roundId === previous?.roundId)
      .map((row) => [row.membershipId, row.rank]),
  );
  const form = formRounds(scored).map(
    (roundId) =>
      new Map(
        history
          .filter((row) => row.roundId === roundId)
          .map((row) => [row.membershipId, row.roundPoints]),
      ),
  );
  const view = (row: TableRowInput): StandingRow => ({
    id: row.membershipId,
    name: nameOf(row),
    rank: row.rank,
    tied: row.tiedWith > 1,
    ...(previous && { change: movement(row.rank, previousRank.get(row.membershipId)) }),
    form: form.map((round) => round.get(row.membershipId) ?? null),
    points: row.totalPoints,
    roundPoints: row.roundPoints,
    gap: row.leaderPoints - row.totalPoints,
    ...(row.seasonExact !== undefined && { exact: row.seasonExact }),
    ...(row.seasonExact !== undefined &&
      row.seasonCorrect !== undefined && { results: row.seasonCorrect - row.seasonExact }),
    you: row.membershipId === you,
  });

  return {
    latest: {
      number: latest.roundNumber,
      live: rounds.find((round) => round.id === latest.roundId)?.state === 'live',
      updatedAt: latest.updatedAt,
    },
    rows: rows.map(view),
    aroundYou: aroundYou.map(view),
  };
};

/** "just now", "4 min ago", "2 hr ago": how fresh a live table is. */
export const updatedAgo = (at: Date, now: Date): string => {
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  const format = new Intl.RelativeTimeFormat('en-GB', { style: 'short' });
  if (minutes < 60) return format.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return format.format(-hours, 'hour');
  return format.format(-Math.floor(hours / 24), 'day');
};

export interface SeasonFact {
  readonly label: string;
  readonly value: string;
}

/**
 * The "Season so far" card, from the viewer's point of view (#449: from a few small reads, not
 * every row). `matchesPlayed` gives each round's finished matches, the "of 10" in "9 of 10".
 */
export const seasonSoFar = ({
  scoredRounds,
  best,
  mine,
  rounds,
  matchesPlayed,
  roundLabel,
}: {
  /** How many rounds the table has rows for. */
  scoredRounds: number;
  /** The most correct picks anyone got in one round, and who. */
  best:
    | {
        readonly name: string | null;
        readonly placeholderName: string | null;
        readonly correct: number;
        readonly roundNumber: number;
      }
    | undefined;
  /** The viewer's rows, one per scored round. */
  mine: readonly {
    readonly roundId: string;
    readonly roundPoints: number;
    readonly correct: number;
  }[];
  rounds: readonly RoundSummary[];
  matchesPlayed: ReadonlyMap<string, number>;
  roundLabel: string;
}) => {
  const facts: SeasonFact[] = [
    { label: 'Rounds played', value: `${String(scoredRounds)} of ${String(rounds.length)}` },
  ];
  if (scoredRounds === 0) return { facts, toGo: rounds.length };

  const of = (roundId: string, correct: number) =>
    `${String(correct)} of ${String(matchesPlayed.get(roundId) ?? correct)}`;

  if (best !== undefined && best.correct > 0) {
    facts.push({
      label: 'Most correct in a round',
      value: `${String(best.correct)} · ${nameOf(best)}, ${roundLabel} ${String(best.roundNumber)}`,
    });
  }

  let yourBest: (typeof mine)[number] | undefined;
  for (const row of mine)
    if (yourBest === undefined || row.correct > yourBest.correct) yourBest = row;
  if (yourBest !== undefined) {
    const average = mine.reduce((sum, row) => sum + row.roundPoints, 0) / mine.length;
    facts.push(
      { label: 'Your best round', value: of(yourBest.roundId, yourBest.correct) },
      { label: 'Average per round', value: average.toFixed(1) },
    );
  }

  return {
    facts,
    toGo: rounds.filter((round) => round.state === 'sealed').length,
  };
};

export interface StartingPointsRow {
  readonly id: string;
  readonly name: string;
  readonly points: number;
  readonly you: boolean;
}

/**
 * The Table's "Starting points" card (#443): players who brought points from before the league
 * moved to the app, most first. Empty when nobody did, and the card stays hidden.
 */
export const startingPointsRows = (
  members: readonly {
    readonly membershipId: string;
    readonly displayName: string | null;
    readonly startingPoints: number;
  }[],
  you: string,
): StartingPointsRow[] =>
  members
    .filter((member) => member.startingPoints > 0)
    .map((member) => ({
      id: member.membershipId,
      name: member.displayName ?? 'A player',
      points: member.startingPoints,
      you: member.membershipId === you,
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

/**
 * The table before a league's first round is scored, when players brought starting points (#509):
 * every active player ranked by those points, ties sharing the place. Empty when nobody has
 * starting points, so the "No table yet" state shows instead.
 */
export const startingTable = (
  members: readonly {
    readonly membershipId: string;
    readonly displayName: string | null;
    readonly startingPoints: number;
  }[],
  you: string,
): StandingRow[] => {
  if (!members.some((member) => member.startingPoints > 0)) return [];
  const sorted = [...members].sort(
    (a, b) =>
      b.startingPoints - a.startingPoints ||
      (a.displayName ?? '').localeCompare(b.displayName ?? ''),
  );
  const leader = sorted[0]?.startingPoints ?? 0;
  const count = new Map<number, number>();
  for (const member of sorted) {
    count.set(member.startingPoints, (count.get(member.startingPoints) ?? 0) + 1);
  }
  return sorted.map((member) => ({
    id: member.membershipId,
    name: member.displayName ?? 'A player',
    // Place = 1 + players with more points, so ties share it.
    rank: 1 + sorted.filter((other) => other.startingPoints > member.startingPoints).length,
    tied: (count.get(member.startingPoints) ?? 0) > 1,
    form: [],
    points: member.startingPoints,
    gap: leader - member.startingPoints,
    you: member.membershipId === you,
  }));
};
