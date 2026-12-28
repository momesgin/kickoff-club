/** The number of the first round that counts in a league, or null for the whole season. */
export interface LeagueStart {
  readonly startsFromRound: number | null;
}

/** Whether a round counts in a league: some start partway through the season. */
export const countsRound = ({ startsFromRound }: LeagueStart, roundNumber: number): boolean =>
  startsFromRound === null || roundNumber >= startsFromRound;
