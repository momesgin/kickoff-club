import { mcpResourceMetadata } from '../../../../../lib/auth/adapters/oauth.ts';
import { auth } from '../../../../../lib/auth/server.ts';

/** Tells an AI app which server signs it in for the MCP endpoint (#48, RFC 9728). */
export const GET = (): Response => Response.json(mcpResourceMetadata(auth()));
