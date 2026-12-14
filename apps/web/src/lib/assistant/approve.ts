import { ActionError, applyChange } from '@kickoff/pool-actions';

import type { ActivityDetails } from '@kickoff/db';
import type { ActionContext, Change } from '@kickoff/pool-actions';

export type ApproveResult =
  | {
      readonly ok: true;
      /** The change that puts it back: Undo sends it here again. */
      readonly undo: Change;
      readonly activity: ActivityDetails;
    }
  | { readonly ok: false; readonly message: string };

/**
 * Makes a change the admin approved on an assistant card, or its undo (#384). The change comes from
 * the browser, so `applyChange` checks it, the admin and that nothing changed since. A problem the
 * admin can fix comes back as a message.
 */
export const approveChange = async (
  context: ActionContext,
  poolId: string,
  change: unknown,
): Promise<ApproveResult> => {
  try {
    return { ok: true, ...(await applyChange(context, poolId, change)) };
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, message: error.message };
    throw error;
  }
};
