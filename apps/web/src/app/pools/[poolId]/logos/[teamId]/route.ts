import { findMembershipStatus, findPoolTeamLogo } from '@kickoff/db';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';

const notFound = () => new Response('Not found', { status: 404 });

/**
 * A team's logo in a pool (#211), for the pool's players only: the admin agreed to show it to
 * this pool, not to anyone with the link. `?v=` is the logo's version, so the browser can keep
 * it until the admin changes it.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<'/pools/[poolId]/logos/[teamId]'>,
) {
  const [{ poolId, teamId }, user] = await Promise.all([params, getCurrentUser()]);
  const { db } = database();
  // Same answer for "no such logo" and "not your pool": an id gives nothing away.
  if (!user || (await findMembershipStatus(db, poolId, user.id)) !== 'active') return notFound();
  const logo = await findPoolTeamLogo(db, poolId, teamId);
  if (!logo) return notFound();

  const current = new URL(request.url).searchParams.get('v') === logo.version;
  return new Response(logo.image, {
    headers: {
      'Content-Type': logo.contentType,
      // Private: only this pool's players may see it. A versioned URL never changes.
      'Cache-Control': current ? 'private, max-age=31536000, immutable' : 'private, no-cache',
      'Content-Security-Policy': "default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
