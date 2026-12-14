import { checkAppConnection, recordAppActivity } from '@kickoff/db';
import { handleMcpRequest } from '@kickoff/mcp-server';

import { verifyMcpToken } from '../../../lib/auth/adapters/oauth.ts';
import { auth, getCurrentUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { limitMcpCall } from '../../../lib/mcp/limit.ts';

const hasBearer = (request: Request) =>
  request.headers.get('authorization')?.toLowerCase().startsWith('bearer ') === true;

/**
 * The person the request acts for, and the AI app acting for them: an app's access token (#48),
 * or the site's own sign-in, which has no app.
 */
const callerOf = async (
  request: Request,
): Promise<{ ok: true; userId: string; clientId?: string } | { ok: false; response: Response }> => {
  if (!hasBearer(request)) {
    const user = await getCurrentUser();
    if (user) return { ok: true, userId: user.id };
  }
  // No token, or a token to check: a missing or bad one gets a 401 that says where to sign in.
  return verifyMcpToken(auth(), request, (userId, clientId) =>
    checkAppConnection(database().db, { userId, clientId, now: new Date() }),
  );
};

/**
 * The Kickoff Club MCP server over HTTP (#47): an AI app reads the person's pools, picks,
 * fixtures and standings. The app signs in with OAuth (#48) and sends its access token; the app's
 * own sign-in also works. Each person gets 30 calls a minute per app, and what each app reads shows
 * on Connected apps › Activity. The server only reads, and only JSON bodies are accepted, so other
 * sites can't send requests with the person's cookie.
 */
export async function POST(request: Request): Promise<Response> {
  const caller = await callerOf(request);
  if (!caller.ok) return caller.response;
  const { db } = database();
  const limited = await limitMcpCall(db, caller, new Date());
  if (limited) return limited;
  const { userId, clientId } = caller;
  return handleMcpRequest(request, {
    db,
    userId,
    onRead:
      clientId === undefined
        ? undefined
        : ({ tool, poolId }) =>
            recordAppActivity(db, { userId, clientId, action: tool, poolId, now: new Date() }),
  });
}

/** Stateless: there are no streams to open or sessions to end. */
const notAllowed = (): Response => new Response(null, { status: 405, headers: { Allow: 'POST' } });

export const GET = notAllowed;
export const DELETE = notAllowed;
