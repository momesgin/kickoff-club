import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../lib/auth/server.ts';
import { poolCookie, poolCookieMaxAge, poolDestination } from '../../../lib/pools/current.ts';
import { loadCurrentPool } from '../../../lib/pools/server.ts';

import type { NextRequest } from 'next/server';

/**
 * Opens one of the player's pools: remembers it in a cookie, then goes to a tab (My picks unless
 * `?to=results` or `?to=table`). A plain link rather than a form, so the switcher, the Your pools
 * page and emails can all point here. Switching only changes what the tabs show, so a GET is
 * safe; links to it must not be prefetched, which would switch pool on hover.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/pools/[poolId]'>,
): Promise<never> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  const { poolId } = await params;
  const { pools } = await loadCurrentPool(user.id);
  // Only the player's own active pools; anything else goes back to the list.
  if (!pools.some((pool) => pool.poolId === poolId)) redirect('/pools');

  (await cookies()).set(poolCookie, poolId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: poolCookieMaxAge,
  });
  redirect(`/${poolDestination(request.nextUrl.searchParams.get('to'))}`);
}
