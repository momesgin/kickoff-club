import { NextResponse } from 'next/server';

import { poolCookie, poolCookieMaxAge, poolIdInPath } from './lib/pools/current.ts';
import { buildContentSecurityPolicy, createNonce } from './lib/security/headers.ts';

import type { NextRequest } from 'next/server';

/**
 * Runs before every page request. It creates a nonce, puts it in the Content-Security-Policy, and
 * passes the policy on to rendering, where Next.js adds the nonce to its own scripts and styles.
 * On a pool's pages it also remembers that pool as the last one opened (pages can't set cookies).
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

  // Only a hint for where `/` lands; the page itself checks the player is in the pool.
  const poolId = poolIdInPath(request.nextUrl.pathname);
  if (poolId !== undefined && request.cookies.get(poolCookie)?.value !== poolId) {
    response.cookies.set(poolCookie, poolId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: poolCookieMaxAge,
    });
  }
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: static files and images don't run scripts, and prefetches reuse the page's
      // policy.
      source: '/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
