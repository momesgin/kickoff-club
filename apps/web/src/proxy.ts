import { NextResponse } from 'next/server';

import { poolCookie, poolCookieMaxAge, poolIdInPath } from './lib/pools/current.ts';
import { inviteCodeInPath, inviteCookie, inviteCookieMaxAge } from './lib/pools/invite.ts';
import { buildContentSecurityPolicy, createNonce } from './lib/security/headers.ts';

import type { NextRequest } from 'next/server';

/**
 * Runs before every page request. It creates a nonce, puts it in the Content-Security-Policy, and
 * passes the policy on to rendering, where Next.js adds the nonce to its own scripts and styles.
 * On a pool's pages it also remembers that pool as the last one opened, and on an invite link the
 * invite, so it survives signing in (pages can't set cookies).
 */
export function proxy(request: NextRequest): NextResponse {
  const csp = buildContentSecurityPolicy({
    nonce: createNonce(),
    isDev: process.env.NODE_ENV === 'development',
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);

  const remember = (name: string, value: string, maxAge: number) => {
    if (request.cookies.get(name)?.value === value) return;
    response.cookies.set(name, value, {
      httpOnly: true,
      // Lax: the cookie still comes back from the Google round trip and the code email's link.
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge,
    });
  };

  // Only hints for where `/` lands; the pages themselves check membership and the code.
  const { pathname } = request.nextUrl;
  const poolId = poolIdInPath(pathname);
  if (poolId !== undefined) remember(poolCookie, poolId, poolCookieMaxAge);
  const inviteCode = inviteCodeInPath(pathname);
  if (inviteCode !== undefined) remember(inviteCookie, inviteCode, inviteCookieMaxAge);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: static files and images don't run scripts, and prefetches reuse the page's
      // policy.
      source:
        '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|icons/|manifest.webmanifest).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
