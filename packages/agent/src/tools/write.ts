import { playerName, proposeRenamePlayer } from '@kickoff/pool-actions';
import { z } from 'zod';

import { defineTool } from './define.ts';
import { adminRole, fromAction } from './pool.ts';

import type { AgentTool } from '../loop.ts';
import type { PoolToolsOptions } from './pool.ts';
import type { Proposal } from '@kickoff/pool-actions';

export interface WriteToolsOptions extends PoolToolsOptions {
  /** Hands a proposal to the admin. Nothing is written until they approve it. */
  readonly propose: (proposal: Proposal) => Promise<void>;
}

/**
 * The assistant's write tools for one pool (#377). They only propose: each asks a pool action to
 * work out the change and its before and after, and hands it to `propose`. Approve calls
 * `applyChange` from `@kickoff/pool-actions`. A co-admin gets none of the admin-only tools, as on
 * the Members tab.
 */
export const createPoolWriteTools = async ({
  db,
  userId,
  poolId,
  now = () => new Date(),
  propose,
}: WriteToolsOptions): Promise<AgentTool[]> => {
  if ((await adminRole(db, userId, poolId)) !== 'admin') return [];
  const context = { db, userId, now };

  return [
    defineTool({
      name: 'rename_player',
      description:
        'Proposes a new name for an imported player, someone from the league’s history who has not joined the app. The admin approves it before anything changes.',
      input: z.object({
        player: z.string().describe('The imported player’s name now, as members lists it'),
        newName: playerName.describe('The new name, 30 characters at most'),
      }),
      run: async (input) => {
        const proposal = await fromAction(() => proposeRenamePlayer(context, poolId, input));
        await propose(proposal);
        return {
          proposed: proposal.summary,
          note: 'Nothing has changed yet. The admin will approve or reject it.',
        };
      },
    }),
  ];
};
