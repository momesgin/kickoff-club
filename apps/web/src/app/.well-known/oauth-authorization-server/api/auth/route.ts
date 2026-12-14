import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider';

import { auth } from '../../../../../lib/auth/server.ts';

/** Where AI apps find how to sign in (#48): the issuer is /api/auth, so its metadata lives here. */
export const GET = (request: Request): Promise<Response> =>
  oauthProviderAuthServerMetadata(auth())(request);
