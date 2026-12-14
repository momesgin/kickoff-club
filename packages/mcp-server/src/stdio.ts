// Runs the MCP server over stdio for an AI app on your own computer. Reads DATABASE_URL and
// KICKOFF_USER_ID (the person to answer for) from the environment or the root .env.
import { connectNodePostgres, loadDbEnv } from '@kickoff/db';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { createKickoffMcpServer } from './server.ts';

const userId = process.env['KICKOFF_USER_ID'];
if (!userId) {
  console.error('Set KICKOFF_USER_ID to the id of the user to answer for.');
  process.exit(1);
}

const connection = connectNodePostgres(loadDbEnv().DATABASE_URL, { maxConnections: 2 });
const server = createKickoffMcpServer({ db: connection.db, userId });
server.server.onclose = () => void connection.close();
await server.connect(new StdioServerTransport());
