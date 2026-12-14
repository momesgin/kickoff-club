import { listPlayerPools, listPoolMembers } from '@kickoff/db';
import {
  everyonesPicks,
  fixtures,
  poolRules,
  standings,
  ToolError as ReadError,
} from '@kickoff/mcp-server/data';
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

/** A reader's "no such round" becomes the loop's ToolError, so the model can try another. */
const read = async (answer: () => Promise<unknown>) => {
  try {
    return await answer();
  } catch (error) {
    if (error instanceof ReadError) throw new ToolError(error.message);
    throw error;
  }
};

/**
 * The assistant's read tools for one pool (#375). They show what an admin sees in the app: picks
 * stay sealed until revealed, and members come without emails. No tool takes a pool id.
 */
export const createPoolReadTools = async ({
  db,
  userId,
  poolId,
  now = () => new Date(),
}: PoolToolsOptions): Promise<AgentTool[]> => {
  const pool = (await listPlayerPools(db, userId)).find((entry) => entry.poolId === poolId);
  if (pool?.role !== 'admin' && pool?.role !== 'co_admin') throw new NotPoolAdminError();
  const reader = { db, userId, now };
  const noInput = z.object({});
  const byRound = z.object({ round });

  return [
    defineTool({
      name: 'pool_rules',
      description: 'How the pool scores picks, when picks lock and when its season starts.',
      input: noInput,
      run: () => read(() => poolRules(reader, poolId)),
    }),
    defineTool({
      name: 'fixtures',
      description: 'The matches of a round, with scores once played.',
      input: byRound,
      run: (input) => read(() => fixtures(reader, poolId, input.round)),
    }),
    defineTool({
      name: 'standings',
      description: 'The pool’s table after a round, the latest scored round by default.',
      input: byRound,
      run: (input) => read(() => standings(reader, poolId, input.round)),
    }),
    defineTool({
      name: 'everyones_picks',
      description: 'Every player’s pick for each match of a round, once the round is revealed.',
      input: byRound,
      run: (input) => read(() => everyonesPicks(reader, poolId, input.round)),
    }),
    defineTool({
      name: 'members',
      description:
        'Everyone in the pool: name, role, total points, and whether they left. An imported player is a name from the pool’s history who has not joined the app.',
      input: noInput,
      run: async () =>
        (await listPoolMembers(db, poolId)).map((member) => ({
          name: member.name,
          role: member.role,
          left: member.status === 'left',
          imported: member.userId === null,
          points: member.totalPoints,
        })),
    }),
  ];
};
