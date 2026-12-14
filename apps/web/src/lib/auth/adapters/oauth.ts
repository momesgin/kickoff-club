import { createResourceServerChallenge } from '@better-auth/oauth-provider';
import { requestToResourceInput, verifyAccessTokenRequest } from 'better-auth/oauth2';

import { mcpResource } from './better-auth.ts';

import type { BetterAuth } from './better-auth.ts';

export type McpTokenResult =
  | { readonly ok: true; readonly userId: string }
  /** The 401 to send back, with a challenge that tells the app where to sign in. */
  | { readonly ok: false; readonly response: Response };

const baseUrlOf = (auth: BetterAuth) => {
  const { baseURL } = auth.options;
  if (typeof baseURL !== 'string') throw new Error('The auth base URL must be a string.');
  return baseURL;
};

const issuerOf = (baseUrl: string) => new URL('/api/auth', baseUrl).href;

/** The protected resource metadata for the MCP endpoint (RFC 9728). */
export const mcpResourceMetadata = (auth: BetterAuth) => {
  const baseUrl = baseUrlOf(auth);
  return {
    resource: mcpResource(baseUrl),
    authorization_servers: [issuerOf(baseUrl)],
    bearer_methods_supported: ['header'],
    resource_name: 'Kickoff Club',
  };
};

/**
 * Checks the access token an AI app sent to the MCP endpoint (#48): signed by us, for the MCP
 * endpoint, not expired. The keys are read in-process, not fetched over HTTP.
 */
export const verifyMcpToken = async (
  auth: BetterAuth,
  request: Request,
): Promise<McpTokenResult> => {
  const baseUrl = baseUrlOf(auth);
  const resource = mcpResource(baseUrl);
  try {
    const claims = await verifyAccessTokenRequest(requestToResourceInput(request), {
      verifyOptions: { audience: resource, issuer: issuerOf(baseUrl) },
      jwksFetch: () => auth.api.getJwks(),
      jwksCacheKey: auth,
    });
    if (typeof claims.sub !== 'string') throw new Error('The token names no user.');
    return { ok: true, userId: claims.sub };
  } catch (error) {
    const challenge = createResourceServerChallenge(error, resource, { request });
    const status = challenge?.statusCode ?? 401;
    const headers = new Headers(challenge?.headers);
    if (!headers.has('www-authenticate')) {
      const metadata = new URL('/.well-known/oauth-protected-resource/api/mcp', baseUrl).href;
      headers.set('www-authenticate', `Bearer resource_metadata="${metadata}"`);
    }
    return {
      ok: false,
      response: Response.json(
        { error: 'Sign in to Kickoff Club to use this connection.' },
        { status, headers },
      ),
    };
  }
};

/** The name an AI app registered with (#48), or null for an unknown or disabled app. */
export const findAppName = async (
  auth: BetterAuth,
  clientId: string,
  headers: Headers,
): Promise<string | null> => {
  try {
    const app = await auth.api.getOAuthClientPublic({ query: { client_id: clientId }, headers });
    return typeof app.client_name === 'string' && app.client_name.trim() !== ''
      ? app.client_name.trim()
      : 'An app';
  } catch {
    return null;
  }
};
