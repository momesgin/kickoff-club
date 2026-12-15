import { placeLabel } from '@kickoff/core';

import type { DeletePoolResult } from '@kickoff/db';
import type { PoolDeletedInput } from '@kickoff/email';

/** The pool name, as typed to confirm a delete: case and spaces at the ends don't matter. */
export const poolNameMatches = (typed: string, poolName: string): boolean =>
  typed.trim().toLocaleLowerCase('en-GB') === poolName.trim().toLocaleLowerCase('en-GB');

/**
 * One recap email for each player of a deleted pool. The admin's own copy says "You deleted";
 * the first-place line is left out for anyone who is first themselves, since their own line says so.
 */
export const poolDeletedEmails = (
  result: Extract<DeletePoolResult, { deleted: true }>,
  admin: { readonly id: string; readonly name: string },
  poolsUrl: string,
): PoolDeletedInput[] =>
  result.players.map((player) => {
    const { standing } = player;
    const first = standing?.rank === 1;
    return {
      to: player.email,
      poolName: result.poolName,
      deletedBy: player.userId === admin.id ? null : admin.name,
      roundWord: result.roundLabel.toLocaleLowerCase('en-GB'),
      standing:
        standing === null
          ? null
          : {
              place: placeLabel(standing.rank),
              shared: standing.shared,
              tableSize: result.tableSize,
              points: standing.points,
              correct: standing.correct,
              picks: standing.picks,
              rounds: standing.rounds,
            },
      leaders: first || standing === null ? null : result.leaders,
      poolsUrl,
    };
  });
