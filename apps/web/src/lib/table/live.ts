import { matchesOn } from '@kickoff/fixtures';

import type { MatchStatus } from '@kickoff/core';

/** When the Table page reloads itself (#535). */
export type TableRefresh =
  | { readonly on: true }
  /** No match on: wait until `nextKickoff`, if there is one, then start. */
  | { readonly on: false; readonly nextKickoff?: Date };

/**
 * Whether the table can still move: while any match of the season is on, by the same rule the
 * live score update uses (from kickoff until a result has had time to settle). That keeps the
 * page reloading after full time, until the table has been worked out again with the result.
 * Otherwise the next kickoff, when it starts again.
 */
export const tableRefresh = (
  rounds: readonly { readonly matches: readonly { kickoffAt: Date; status: MatchStatus }[] }[],
  now: Date,
): TableRefresh => {
  const matches = rounds.flatMap((round) => round.matches);
  if (matchesOn(matches, now).length > 0) return { on: true };
  const toCome = matches
    .filter((match) => match.status === 'scheduled' && match.kickoffAt.getTime() > now.getTime())
    .map((match) => match.kickoffAt.getTime());
  return toCome.length === 0
    ? { on: false }
    : { on: false, nextKickoff: new Date(Math.min(...toCome)) };
};
