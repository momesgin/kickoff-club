import { z } from 'zod';

import { ActionError } from './context.ts';
import { applyRenamePlayer, renamePlayerChange } from './rename-player.ts';

import type { ActionContext } from './context.ts';
import type { ActivityDetails } from '@kickoff/db';

/**
 * Every change that waits for an admin's approval, as plain JSON. It goes to the browser and comes
 * back with Approve, so it is checked again then, and it can't do more than the admin could from
 * Manage.
 */
export const changeSchema = z.discriminatedUnion('kind', [renamePlayerChange]);

export type Change = z.infer<typeof changeSchema>;

/** A change, and what the approval card shows: one line, and each value before and after. */
export interface Proposal {
  readonly change: Change;
  readonly summary: string;
  readonly rows: readonly {
    readonly label: string;
    readonly before: string;
    readonly after: string;
  }[];
}

export interface AppliedChange {
  /** The change that puts it back: Undo applies it. */
  readonly undo: Change;
  /** The line for the pool's activity log, under the admin's name. */
  readonly activity: ActivityDetails;
}

/** Makes an approved change, or its undo. `change` is checked here, as it came from the browser. */
export const applyChange = async (
  context: ActionContext,
  poolId: string,
  change: unknown,
): Promise<AppliedChange> => {
  const parsed = changeSchema.safeParse(change);
  if (!parsed.success) throw new ActionError('That change is not valid.');
  // One kind so far. The next one adds a switch on `parsed.data.kind`.
  return applyRenamePlayer(context, poolId, parsed.data);
};
