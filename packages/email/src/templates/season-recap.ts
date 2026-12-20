/** Where the reader ended on a pool's last revealed table. */
export interface SeasonStanding {
  /** "3rd". */
  readonly place: string;
  /** Another player had the same place. */
  readonly shared: boolean;
  readonly tableSize: number;
  readonly points: number;
  readonly correct: number;
  /** Exact scores, also counted in `correct`. Null in a league that reads taps. */
  readonly exact: number | null;
  /** Every pick that counted: correct, wrong and missed. */
  readonly picks: number;
  readonly rounds: number;
}

/** First place on the last table. */
export interface SeasonLeaders {
  readonly names: readonly string[];
  readonly points: number;
}

const plural = (count: number, word: string) =>
  `${String(count)} ${count === 1 ? word : `${word}s`}`;

/** "Sara", "Sara and Kim", "Sara, Kim and Ali". */
export const joinNames = (names: readonly string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

/** How the reader's season went, one sentence a line. Empty when they have no place. */
export const seasonRecapLines = ({
  standing,
  leaders,
  roundWord,
}: {
  readonly standing: SeasonStanding | null;
  /** Left out (null) when the reader is one of them, since their own line says so. */
  readonly leaders: SeasonLeaders | null;
  /** "matchweek". */
  readonly roundWord: string;
}): string[] => {
  if (standing === null) return [];
  const lines = [
    `You finished ${standing.shared ? 'joint ' : ''}${standing.place} of ${String(standing.tableSize)} with ${plural(standing.points, 'point')}.`,
    `You got ${String(standing.correct)} of ${plural(standing.picks, 'pick')} right over ${plural(standing.rounds, roundWord)}${standing.exact === null ? '' : `, ${String(standing.exact)} with the exact score`}.`,
  ];
  if (leaders !== null && leaders.names.length > 0) {
    lines.push(
      leaders.names.length === 1
        ? `${joinNames(leaders.names)} finished first with ${plural(leaders.points, 'point')}.`
        : `${joinNames(leaders.names)} shared first place with ${plural(leaders.points, 'point')}.`,
    );
  }
  return lines;
};
