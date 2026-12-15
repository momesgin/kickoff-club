import { emailRecap } from './recap.ts';

import type { DeletePoolResult } from '@kickoff/db';
import type { PoolDeletedInput } from '@kickoff/email';

/** The pool name, as typed to confirm a delete: case and spaces at the ends don't matter. */
export const poolNameMatches = (typed: string, poolName: string): boolean =>
  typed.trim().toLocaleLowerCase('en-GB') === poolName.trim().toLocaleLowerCase('en-GB');

/** One recap email for each player of a deleted pool. The admin's own copy says "You deleted". */
export const poolDeletedEmails = (
  result: Extract<DeletePoolResult, { deleted: true }>,
  admin: { readonly id: string; readonly name: string },
  poolsUrl: string,
): PoolDeletedInput[] =>
  result.players.map((player) => ({
    to: player.email,
    poolName: result.poolName,
    deletedBy: player.userId === admin.id ? null : admin.name,
    roundWord: result.roundLabel.toLocaleLowerCase('en-GB'),
    ...emailRecap(player.standing, result),
    poolsUrl,
  }));
