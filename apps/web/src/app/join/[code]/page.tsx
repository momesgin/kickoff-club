import { findPoolInvite } from '@kickoff/db';
import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { looksLikeInviteCode } from '../../_landing/invite.ts';
import { Landing } from '../../_landing/Landing.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Join a pool',
  // Invite links are private: keep them out of search engines even if one gets posted publicly.
  robots: { index: false, follow: false },
};

/** A pool's invite link. Signed out, it is the landing page with who invited you and to what. */
export default async function JoinPage({ params }: PageProps<'/join/[code]'>) {
  const [{ code }, user] = await Promise.all([params, getCurrentUser()]);
  // Asking to join, and coming back here after signing in, arrive with the join flow (#42).
  if (user) redirect('/');

  const invite = looksLikeInviteCode(code) ? await findPoolInvite(database().db, code) : null;

  return invite ? (
    <Landing googleEnabled={isGoogleEnabled()} invite={invite} />
  ) : (
    <Landing googleEnabled={isGoogleEnabled()} inviteGone />
  );
}
