import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';

import { createKickoffMcpServer } from './server.ts';

import type { KickoffMcpOptions } from './server.ts';

/**
 * Answers one MCP request over HTTP for a person the caller has already signed in. Stateless: a
 * new server for every request, JSON answers and no open streams, which suits serverless hosts.
 */
export const handleMcpRequest = async (
  request: Request,
  options: KickoffMcpOptions,
): Promise<Response> => {
  const server = createKickoffMcpServer(options);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
};
