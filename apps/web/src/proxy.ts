import { NextResponse } from 'next/server';

import { inviteCodeInPath, inviteCookie, inviteCookieMaxAge } from './lib/pools/invite.ts';
import { buildContentSecurityPolicy, createNonce } from './lib/security/headers.ts';

import type { NextRequest } from 'next/server';

/**
 * Runs before every page request. It creates a nonce, puts it in the Content-Security-Policy, and
 * passes the policy on to rendering, where Next.js adds the nonce to its own scripts and styles.
 * On an invite link it also remembers the invite, so it survives signing in (pages can't set
 * cookies).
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

  // Only a hint for where `/` lands; the join page itself checks the code.
  const inviteCode = inviteCodeInPath(request.nextUrl.pathname);
  if (inviteCode !== undefined) remember(inviteCookie, inviteCode, inviteCookieMaxAge);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: static files and images don't run scripts, and prefetches reuse the page's
      // policy.
      source:
        '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|icons/|patterns/|manifest.webmanifest).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
