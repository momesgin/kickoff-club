/** What My picks and Results know about one season the player has a league in. */
export interface SeasonChoice {
  readonly seasonId: string;
  /** Every match of the season is over (#411). */
  readonly finished: boolean;
  /** The deadline of the round to pick now, if the season has one open. */
  readonly openDeadline?: Date;
}

/**
 * The season My picks and Results show (#446). One pick counts in every league of a season, so the
 * pages show one season, not one league. A player in leagues of more than one season sees one
 * still going, the one with the soonest open deadline first; once every season is over, the first.
 */
export const chooseSeason = (seasons: readonly SeasonChoice[]): SeasonChoice | undefined => {
  const going = seasons.filter((season) => !season.finished);
  const open = going
    .flatMap((season) =>
      season.openDeadline ? [{ season, deadline: season.openDeadline.getTime() }] : [],
    )
    .sort((a, b) => a.deadline - b.deadline);
  return open[0]?.season ?? going[0] ?? seasons[0];
};
