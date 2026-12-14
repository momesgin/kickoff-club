import {
  ActionError,
  everyonesPicks,
  fixtures,
  poolMembers,
  poolRules,
  requirePoolAdmin,
  standings,
} from '@kickoff/pool-actions';
import { z } from 'zod';

import { ToolError } from '../loop.ts';
import { defineTool } from './define.ts';

import type { AgentTool } from '../loop.ts';
import type { Database } from '@kickoff/db';

export interface PoolToolsOptions {
  readonly db: Database;
  /** The admin using the assistant. */
  readonly userId: string;
  /** The pool the assistant works on. The model can't choose another. */
  readonly poolId: string;
  readonly now?: () => Date;
}

/** Thrown when the person may not use the assistant on this pool. */
export class NotPoolAdminError extends Error {
  constructor() {
    super('Only the pool’s admins can use the assistant.');
    this.name = 'NotPoolAdminError';
  }
}

const round = z
  .number()
  .int()
  .min(1)
  .max(99)
  .optional()
  .describe('The round number. Leave it out for the current round.');

/** A problem the person can fix, like "no such round", goes back to the model as a ToolError. */
const read = async (answer: () => Promise<unknown>) => {
  try {
    return await answer();
  } catch (error) {
    if (error instanceof ActionError) throw new ToolError(error.message);
    throw error;
  }
};

/**
 * The assistant's read tools for one pool (#375), each a thin layer over a pool action. They show
 * what an admin sees in the app: picks stay sealed until revealed, and members come without
 * emails. No tool takes a pool id.
 */
export const createPoolReadTools = async ({
  db,
  userId,
  poolId,
  now = () => new Date(),
}: PoolToolsOptions): Promise<AgentTool[]> => {
  const context = { db, userId, now };
  await requirePoolAdmin(context, poolId).catch((error: unknown) => {
    throw error instanceof ActionError ? new NotPoolAdminError() : error;
  });
  const noInput = z.object({});
  const byRound = z.object({ round });

  return [
    defineTool({
      name: 'pool_rules',
      description: 'How the pool scores picks, when picks lock and when its season starts.',
      input: noInput,
      run: () => read(() => poolRules(context, poolId)),
    }),
    defineTool({
      name: 'fixtures',
      description: 'The matches of a round, with scores once played.',
      input: byRound,
      run: (input) => read(() => fixtures(context, poolId, input.round)),
    }),
    defineTool({
      name: 'standings',
      description: 'The pool’s table after a round, the latest scored round by default.',
      input: byRound,
      run: (input) => read(() => standings(context, poolId, input.round)),
    }),
    defineTool({
      name: 'everyones_picks',
      description: 'Every player’s pick for each match of a round, once the round is revealed.',
      input: byRound,
      run: (input) => read(() => everyonesPicks(context, poolId, input.round)),
    }),
    defineTool({
      name: 'members',
      description:
        'Everyone in the pool: name, role, total points, and whether they left. An imported player is a name from the pool’s history who has not joined the app.',
      input: noInput,
      run: () => read(() => poolMembers(context, poolId)),
    }),
  ];
};
