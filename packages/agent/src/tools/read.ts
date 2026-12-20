import { everyonesPicks, fixtures, poolMembers, poolRules, standings } from '@kickoff/pool-actions';
import { z } from 'zod';

import { defineTool } from './define.ts';
import { adminRole, fromAction } from './pool.ts';

import type { AgentTool } from '../loop.ts';
import type { PoolToolsOptions } from './pool.ts';

const round = z
  .number()
  .int()
  .min(1)
  .max(99)
  .optional()
  .describe('The round number. Leave it out for the current round.');

const limit = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe('How many players a page has: 50 if left out, at most 100.');
const page = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe(
    'Which page of players to read: 1 if left out. The answer says how many pages there are.',
  );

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
  await adminRole(db, userId, poolId);
  const context = { db, userId, now };
  const noInput = z.object({});
  const byRound = z.object({ round });
  const byRoundPaged = z.object({ round, limit, page });

  return [
    defineTool({
      name: 'pool_rules',
      description: 'How the league scores picks, when picks lock and when its season starts.',
      input: noInput,
      run: () => fromAction(() => poolRules(context, poolId)),
    }),
    defineTool({
      name: 'fixtures',
      description: 'The matches of a round, with scores once played.',
      input: byRound,
      run: (input) => fromAction(() => fixtures(context, poolId, input.round)),
    }),
    defineTool({
      name: 'standings',
      description:
        'The league’s table after a round, the latest scored round by default, with exact scores and right results in a score league. One page of players at a time, with how many players there are in all.',
      input: byRoundPaged,
      run: (input) =>
        fromAction(() =>
          standings(context, poolId, input.round, { limit: input.limit, page: input.page }),
        ),
    }),
    defineTool({
      name: 'everyones_picks',
      description:
        'Players’ picks for each match of a round, once the round is revealed: scores and points in a score league, taps in a Home or Away league. One page of players at a time, best in the round first, with how many players there are in all.',
      input: byRoundPaged,
      run: (input) =>
        fromAction(() =>
          everyonesPicks(context, poolId, input.round, { limit: input.limit, page: input.page }),
        ),
    }),
    defineTool({
      name: 'members',
      description:
        'Everyone in the league: name, role, total points, and whether they left. An imported player is a name from the league’s history who has not joined the app.',
      input: noInput,
      run: () => fromAction(() => poolMembers(context, poolId)),
    }),
  ];
};
