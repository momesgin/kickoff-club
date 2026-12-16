import { listPlayerPools } from '@kickoff/db';
import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../lib/auth/server.ts';
import { database } from '../lib/db.ts';
import { picksHref } from '../lib/pools/current.ts';
import { unansweredInvite } from '../lib/pools/join.ts';
import { Landing } from './_landing/Landing.tsx';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user && !user.onboarded) redirect('/welcome');
  // A player in a league starts on My picks, which counts in all of them (#446); anyone else
  // starts on Leagues, to create or join one. The landing page is for people who aren't signed in.
  if (user) {
    // Signed in from an invite link: back to it, to ask to join.
    const code = await unansweredInvite(user.id);
    if (code !== undefined) redirect(`/join/${code}`);
    const pools = await listPlayerPools(database().db, user.id);
    redirect(pools.length > 0 ? picksHref : '/leagues');
  }

  return <Landing googleEnabled={isGoogleEnabled()} />;
}
