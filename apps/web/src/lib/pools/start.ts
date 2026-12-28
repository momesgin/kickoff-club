import { formatKickoff } from '@kickoff/core';

import type { StartRound } from '@kickoff/db';

/** The number of the first round that counts in a league, or null for the whole season. */
export interface LeagueStart {
  readonly startsFromRound: number | null;
}

/** Whether a round counts in a league: some start partway through the season. */
export const countsRound = ({ startsFromRound }: LeagueStart, roundNumber: number): boolean =>
  startsFromRound === null || roundNumber >= startsFromRound;

/** A round on Create a league that the league can start from. */
export interface StartOption {
  readonly number: number;
  /** "Tue 29 Dec, 12:30", in the player's time zone. */
  readonly locksAt: string;
  /** Points from before the app can still be added to a league that starts here. */
  readonly takesPoints: boolean;
}

/** What Create a league offers for when a new league starts. */
export interface StartChoices {
  readonly seasonStarted: boolean;
  /** Still open for picks, in order. Empty when the season has no round left to pick. */
  readonly rounds: readonly StartOption[];
  /** The number of the round chosen at first: the one that locks next. */
  readonly next: number | undefined;
}

/**
 * The rounds a new league can start from. Before the season starts, the first round is left out:
 * starting there is the same as the whole season.
 */
export const startChoices = (
  { seasonStarted, rounds }: { seasonStarted: boolean; rounds: readonly StartRound[] },
  timeZone: string,
): StartChoices => {
  const offered = seasonStarted ? rounds : rounds.slice(1);
  const [next] = offered.toSorted((a, b) => a.deadline.getTime() - b.deadline.getTime());
  return {
    seasonStarted,
    rounds: offered.map(({ number, deadline, takesPoints }) => ({
      number,
      locksAt: formatKickoff(deadline, timeZone),
      takesPoints,
    })),
    next: next?.number,
  };
};
