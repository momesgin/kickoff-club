import { movement, placeLabel, roundTitle } from '@kickoff/core';

import type { RoundSummary } from '../results/view.ts';
import type { StandingRow } from '@kickoff/ui';

/** One player's table row after one round, as the database gives it. */
export interface StandingInput {
  readonly roundId: string;
  readonly roundNumber: number;
  readonly membershipId: string;
  readonly name: string | null;
  readonly placeholderName: string | null;
  readonly roundPoints: number;
  readonly correct: number;
  readonly wrong: number;
  readonly missed: number;
  readonly totalPoints: number;
  readonly rank: number;
  readonly updatedAt: Date;
}

const FORM_ROUNDS = 5;

const nameOf = (row: StandingInput) => row.name ?? row.placeholderName ?? 'A player';

/** The scored rounds in order, each with its rows. */
const byRound = (standings: readonly StandingInput[]) => {
  const rounds = new Map<string, { number: number; rows: StandingInput[] }>();
  for (const row of standings) {
    const round = rounds.get(row.roundId) ?? { number: row.roundNumber, rows: [] };
    round.rows.push(row);
    rounds.set(row.roundId, round);
  }
  return [...rounds].map(([id, round]) => ({ id, ...round })).sort((a, b) => a.number - b.number);
};

export interface SeasonTableView {
  /** The latest round in the table; undefined before the first round is scored. */
  readonly latest?: {
    readonly number: number;
    /** The round's own name, e.g. "Final". Numbered rounds have none. */
    readonly name: string | null;
    /** Still being played: the table includes it "so far". */
    readonly live: boolean;
    /** When the reveal job last rewrote it. */
    readonly updatedAt: Date;
  };
  readonly rows: readonly StandingRow[];
}

/**
 * The season table after the latest scored round: place (ties shared), places moved since the
 * round before, points in each of the last five rounds, this round's points and the gap to the
 * leader.
 */
export const seasonTable = ({
  standings,
  rounds,
  you,
}: {
  standings: readonly StandingInput[];
  rounds: readonly RoundSummary[];
  you: string;
}): SeasonTableView => {
  const scored = byRound(standings);
  const latest = scored.at(-1);
  if (latest === undefined) return { rows: [] };

  const previous = scored.at(-2);
  const previousRank = new Map(previous?.rows.map((row) => [row.membershipId, row.rank]));
  const form = scored
    .slice(-FORM_ROUNDS)
    .map((round) => new Map(round.rows.map((row) => [row.membershipId, row.roundPoints])));
  const leader = Math.max(...latest.rows.map((row) => row.totalPoints));
  const rows = [...latest.rows]
    .sort((a, b) => a.rank - b.rank || nameOf(a).localeCompare(nameOf(b)))
    .map((row): StandingRow => ({
      id: row.membershipId,
      name: nameOf(row),
      rank: row.rank,
      tied: latest.rows.filter((other) => other.rank === row.rank).length > 1,
      ...(previous && { change: movement(row.rank, previousRank.get(row.membershipId)) }),
      form: form.map((round) => round.get(row.membershipId) ?? null),
      points: row.totalPoints,
      roundPoints: row.roundPoints,
      gap: leader - row.totalPoints,
      you: row.membershipId === you,
    }));

  return {
    latest: {
      number: latest.number,
      name: rounds.find((round) => round.id === latest.id)?.name ?? null,
      live: rounds.find((round) => round.id === latest.id)?.state === 'live',
      updatedAt: new Date(Math.max(...latest.rows.map((row) => row.updatedAt.getTime()))),
    },
    rows,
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
 * The "Season so far" card and the profile's headline numbers, from the viewer's point of view.
 * `matchesPlayed` gives each round's finished matches, the "of 10" in "9 of 10".
 */
export const seasonSoFar = ({
  standings,
  rounds,
  matchesPlayed,
  you,
  roundLabel,
}: {
  standings: readonly StandingInput[];
  rounds: readonly RoundSummary[];
  matchesPlayed: ReadonlyMap<string, number>;
  you: string;
  roundLabel: string;
}) => {
  const scored = byRound(standings);
  const latest = scored.at(-1);
  const facts: SeasonFact[] = [
    { label: 'Rounds played', value: `${String(scored.length)} of ${String(rounds.length)}` },
  ];
  if (latest === undefined) return { facts, toGo: rounds.length };

  const of = (roundId: string, correct: number) =>
    `${String(correct)} of ${String(matchesPlayed.get(roundId) ?? correct)}`;

  let best: StandingInput | undefined;
  for (const row of standings) if (best === undefined || row.correct > best.correct) best = row;
  if (best !== undefined && best.correct > 0) {
    const { roundId, roundNumber } = best;
    const name = rounds.find((round) => round.id === roundId)?.name;
    facts.push({
      label: 'Most correct in a round',
      value: `${String(best.correct)} · ${nameOf(best)}, ${roundTitle(roundLabel, { number: roundNumber, name })}`,
    });
  }

  const mine = standings.filter((row) => row.membershipId === you);
  let yourBest: StandingInput | undefined;
  for (const row of mine)
    if (yourBest === undefined || row.correct > yourBest.correct) yourBest = row;
  const now = latest.rows.find((row) => row.membershipId === you);
  let yours: { rank: string; points: string; correct: string; bestRound: string } | undefined;
  if (yourBest !== undefined && now !== undefined) {
    const bestRound = of(yourBest.roundId, yourBest.correct);
    const average = mine.reduce((sum, row) => sum + row.roundPoints, 0) / mine.length;
    facts.push(
      { label: 'Your best round', value: bestRound },
      { label: 'Average per round', value: average.toFixed(1) },
    );
    const correct = mine.reduce((sum, row) => sum + row.correct, 0);
    const picked = mine.reduce((sum, row) => sum + row.correct + row.wrong + row.missed, 0);
    yours = {
      rank: placeLabel(now.rank, latest.rows.filter((row) => row.rank === now.rank).length > 1),
      points: String(now.totalPoints),
      correct: picked === 0 ? '–' : `${String(Math.round((100 * correct) / picked))}%`,
      bestRound,
    };
  }

  return {
    facts,
    toGo: rounds.filter((round) => round.state === 'sealed').length,
    you: yours,
  };
};
