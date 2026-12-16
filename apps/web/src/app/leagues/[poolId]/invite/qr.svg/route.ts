import { findInviteCode, isPoolAdmin } from '@kickoff/db';

import { env } from '../../../../../env.ts';
import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { inviteUrl } from '../../../../../lib/pools/invite.ts';
import { inviteQrSvg } from '../../../../../lib/pools/qr.ts';

/**
 * The pool's invite link as a QR code, for its admins. `?download` saves it as a file to print.
 * A route rather than inline SVG, so the page can show it as an image and offer the same URL to
 * save.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<'/leagues/[poolId]/invite/qr.svg'>,
) {
  const [{ poolId }, user] = await Promise.all([params, getCurrentUser()]);
  const { db } = database();
  // Same answer for "no such pool" and "not yours": a pool id gives nothing away.
  if (!user || !(await isPoolAdmin(db, poolId, user.id))) {
    return new Response('Not found', { status: 404 });
  }
  const code = await findInviteCode(db, poolId);
  if (code === undefined) return new Response('Not found', { status: 404 });

  const svg = await inviteQrSvg(inviteUrl(env().appUrl, code));
  const download = new URL(request.url).searchParams.has('download');
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      // The code is private: never in a shared cache.
      'Cache-Control': 'private, no-store',
      // An SVG opened on its own is a document: let it run and load nothing.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'X-Content-Type-Options': 'nosniff',
      ...(download && {
        'Content-Disposition': 'attachment; filename="kickoff-club-invite.svg"',
      }),
    },
  });
}
