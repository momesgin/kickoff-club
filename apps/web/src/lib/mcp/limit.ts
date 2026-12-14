import { consumeRequestLimit } from '@kickoff/db';

import type { Database } from '@kickoff/db';

/** Calls each person can make through each app (#48): plenty for a chat, too few to scrape. */
export const MCP_LIMIT = { limit: 30, windowMs: 60 * 1000 };

/**
 * Counts one MCP call for the person and the app making it, or for the site's own sign-in when
 * there is no app. Returns the 429 to send once they're over the limit, or null to carry on.
 */
export const limitMcpCall = async (
  db: Database,
  caller: { readonly userId: string; readonly clientId?: string },
  now: Date,
): Promise<Response | null> => {
  const key = `mcp:${caller.clientId ?? 'site'}:${caller.userId}`;
  if (await consumeRequestLimit(db, key, MCP_LIMIT, now)) return null;
  return Response.json(
    {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32000, message: 'Too many requests. Try again in a minute.' },
    },
    { status: 429, headers: { 'Retry-After': String(MCP_LIMIT.windowMs / 1000) } },
  );
};
