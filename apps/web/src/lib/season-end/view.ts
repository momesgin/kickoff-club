import { placeLabel } from '@kickoff/core';

import type { PoolRecap } from '@kickoff/core';

export interface SeasonOverView {
  /** "Sara won Local League with 243 points". Null before any round was revealed. */
  readonly winner: string | null;
  /** Null for a player with no place on the last table. */
  readonly mine: {
    readonly place: string;
    readonly points: string;
    readonly correct: string;
    /** Null in a league that reads taps. */
    readonly exact: string | null;
  } | null;
}

const points = (count: number) => `${String(count)} ${count === 1 ? 'point' : 'points'}`;

/** "Sara", "Sara and Kim", "Sara, Kim and Ali". */
const joinNames = (names: readonly string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

/** What the season-over card on My picks says, from the pool's recap. */
export const seasonOverView = (
  recap: PoolRecap,
  { poolName, membershipId }: { readonly poolName: string; readonly membershipId: string },
): SeasonOverView => {
  const standing = recap.standings.get(membershipId);
  const { leaders } = recap;
  let winner: string | null = null;
  if (leaders !== null) {
    const youWon = standing?.rank === 1;
    winner =
      leaders.names.length === 1
        ? `${youWon ? 'You' : joinNames(leaders.names)} won ${poolName} with ${points(leaders.points)}`
        : `${joinNames(leaders.names)} shared first place in ${poolName} with ${points(leaders.points)}`;
  }
  return {
    winner,
    mine:
      standing === undefined
        ? null
        : {
            place: `${placeLabel(standing.rank, standing.shared)} of ${String(recap.tableSize)}`,
            points: String(standing.points),
            correct: `${String(standing.correct)} of ${String(standing.picks)}`,
            exact: standing.exact === null ? null : String(standing.exact),
          },
  };
};
