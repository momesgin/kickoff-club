import { oauthProviderOpenIdConfigMetadata } from '@better-auth/oauth-provider';

import { auth } from '../../../../../lib/auth/server.ts';

/** The same sign-in details in the OpenID form, for apps that look for this one first (#48). */
export const GET = (request: Request): Promise<Response> =>
  oauthProviderOpenIdConfigMetadata(auth())(request);
