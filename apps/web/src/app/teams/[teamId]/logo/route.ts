import { findTeamLogo } from '@kickoff/db';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';

const notFound = () => new Response('Not found', { status: 404 });

/**
 * A team's own logo (#511), for signed-in players: a competition league's admin added it, and it
 * shows in every league. `?v=` is the logo's version, so the browser can keep it until the admin
 * changes it.
 */
export async function GET(request: Request, { params }: RouteContext<'/teams/[teamId]/logo'>) {
  const [{ teamId }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) return notFound();
  const logo = await findTeamLogo(database().db, teamId);
  if (!logo) return notFound();

  const current = new URL(request.url).searchParams.get('v') === logo.version;
  return new Response(logo.image, {
    headers: {
      'Content-Type': logo.contentType,
      // Private: only for signed-in players. A versioned URL never changes.
      'Cache-Control': current ? 'private, max-age=31536000, immutable' : 'private, no-cache',
      'Content-Security-Policy': "default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
