import { findMembershipStatus, findPoolLogo, isPoolInviteCode } from '@kickoff/db';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';

const notFound = () => new Response('Not found', { status: 404 });

/** Whether the request may see the pool's logo: a player in the pool, or someone with its invite. */
const mayView = async (poolId: string, invite: string | null): Promise<boolean> => {
  const { db } = database();
  if (invite !== null && (await isPoolInviteCode(db, poolId, invite))) return true;
  const user = await getCurrentUser();
  return user !== null && (await findMembershipStatus(db, poolId, user.id)) === 'active';
};

/**
 * A pool's uploaded logo, for the pool's players, and for anyone holding its invite link, who
 * already sees the pool's name. `?v=` is the logo's version, so the browser can keep it until the
 * admin changes it. `?invite=` is the invite code.
 */
export async function GET(request: Request, { params }: RouteContext<'/leagues/[poolId]/logo'>) {
  const { poolId } = await params;
  const search = new URL(request.url).searchParams;
  // Same answer for "no logo" and "not your pool": an id gives nothing away.
  if (!(await mayView(poolId, search.get('invite')))) return notFound();
  const logo = await findPoolLogo(database().db, poolId);
  if (!logo) return notFound();

  const current = search.get('v') === logo.version;
  return new Response(logo.image, {
    headers: {
      'Content-Type': logo.contentType,
      // Private: only this pool's players and invitees may see it. A versioned URL never changes.
      'Cache-Control': current ? 'private, max-age=31536000, immutable' : 'private, no-cache',
      'Content-Security-Policy': "default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
