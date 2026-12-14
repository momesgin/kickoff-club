import { handleMcpRequest } from '@kickoff/mcp-server';

import { getCurrentUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';

/**
 * The Kickoff Club MCP server over HTTP (#47): an AI app reads the signed-in person's pools,
 * picks, fixtures and standings. For now it needs the app's own sign-in; OAuth for AI apps comes
 * with #48. The server only reads, and only JSON bodies are accepted, so other sites can't send
 * requests with the person's cookie.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Sign in to Kickoff Club first.' }, { status: 401 });
  return handleMcpRequest(request, { db: database().db, userId: user.id });
}

/** Stateless: there are no streams to open or sessions to end. */
const notAllowed = (): Response => new Response(null, { status: 405, headers: { Allow: 'POST' } });

export const GET = notAllowed;
export const DELETE = notAllowed;
