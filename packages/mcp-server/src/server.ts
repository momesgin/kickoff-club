import {
  ActionError,
  everyonesPicks,
  fixtures,
  myPicks,
  myPools,
  poolRules,
  standings,
} from '@kickoff/pool-actions';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import type { Database } from '@kickoff/db';
import type { ActionContext } from '@kickoff/pool-actions';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export interface KickoffMcpOptions {
  readonly db: Database;
  /** The person the AI app acts for. Every tool only sees what they can see in the app. */
  readonly userId: string;
  readonly now?: () => Date;
  /** Called after each tool answers, so the read can be shown to the person (#48). */
  readonly onRead?: (read: { readonly tool: string; readonly poolId?: string }) => Promise<void>;
}

const poolId = z.uuid().describe('The league’s id, from my_pools');
const round = z
  .number()
  .int()
  .min(1)
  .max(99)
  .optional()
  .describe('The round number. Leave it out for the round to pick now');

const limit = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe('How many players a page has: 50 if left out, at most 100');
const page = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe(
    'Which page of players to read: 1 if left out. The answer says how many pages there are',
  );

// Every tool only reads, and only from Kickoff Club's own data.
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

const answerWith =
  (onRead: KickoffMcpOptions['onRead']) =>
  async (tool: string, read: () => Promise<unknown>, poolId?: string): Promise<CallToolResult> => {
    try {
      const text = JSON.stringify(await read(), null, 2);
      await onRead?.({ tool, poolId });
      return { content: [{ type: 'text', text }] };
    } catch (error) {
      if (!(error instanceof ActionError)) throw error;
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  };

/**
 * Kickoff Club as an MCP server (#47): read-only tools for one signed-in person's pools, picks,
 * fixtures, standings and rules. It never returns another player's pick, and a pick's tap or score
 * only once it has been revealed.
 */
export const createKickoffMcpServer = ({
  db,
  userId,
  now = () => new Date(),
  onRead,
}: KickoffMcpOptions): McpServer => {
  const context: ActionContext = { db, userId, now };
  const answer = answerWith(onRead);
  const server = new McpServer(
    { name: 'kickoff-club', version: '0.1.0' },
    {
      instructions:
        'Kickoff Club is a football picks game played in leagues. Call my_pools first to get league ids.',
    },
  );

  server.registerTool(
    'my_pools',
    {
      title: 'My leagues',
      description: 'The leagues you play in, with their ids and your role.',
      annotations: readOnly,
    },
    () => answer('my_pools', () => myPools(context)),
  );

  server.registerTool(
    'fixtures',
    {
      title: 'Fixtures',
      description: 'The matches of a round in a league’s competition, with scores once played.',
      inputSchema: { poolId, round },
      annotations: readOnly,
    },
    (input) => answer('fixtures', () => fixtures(context, input.poolId, input.round), input.poolId),
  );

  server.registerTool(
    'my_picks',
    {
      title: 'My picks',
      description:
        'Your own picks in a round: the Home or Away tap and the score, each shown only after the deadline. Before it, only whether you made each one.',
      inputSchema: { poolId, round },
      annotations: readOnly,
    },
    (input) => answer('my_picks', () => myPicks(context, input.poolId, input.round), input.poolId),
  );

  server.registerTool(
    'everyones_picks',
    {
      title: 'Everyone’s picks',
      description:
        'Players’ picks for each match of a round, once the round is revealed after its deadline: scores and points in a score league, taps in a Home or Away league. One page of players at a time, best in the round first, with how many players there are in all.',
      inputSchema: { poolId, round, limit, page },
      annotations: readOnly,
    },
    (input) =>
      answer(
        'everyones_picks',
        () =>
          everyonesPicks(context, input.poolId, input.round, {
            limit: input.limit,
            page: input.page,
          }),
        input.poolId,
      ),
  );

  server.registerTool(
    'standings',
    {
      title: 'Standings',
      description:
        'The league’s table after a round, the latest scored round by default, with exact scores and right results in a score league. One page of players at a time, with how many players there are in all and your own place.',
      inputSchema: { poolId, round, limit, page },
      annotations: readOnly,
    },
    (input) =>
      answer(
        'standings',
        () =>
          standings(context, input.poolId, input.round, { limit: input.limit, page: input.page }),
        input.poolId,
      ),
  );

  server.registerTool(
    'pool_rules',
    {
      title: 'League rules',
      description: 'How the league scores picks, when picks lock and when the season starts.',
      inputSchema: { poolId },
      annotations: readOnly,
    },
    (input) => answer('pool_rules', () => poolRules(context, input.poolId), input.poolId),
  );

  return server;
};
