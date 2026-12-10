import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../lib/auth/server.ts';
import { poolHref } from '../lib/pools/current.ts';
import { unansweredInvite } from '../lib/pools/join.ts';
import { loadLastPool } from '../lib/pools/server.ts';
import { Landing } from './_landing/Landing.tsx';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user && !user.onboarded) redirect('/welcome');
  // A player in one pool starts on their picks; anyone else picks a pool first. The landing page
  // is for people who aren't signed in.
  if (user) {
    // Signed in from an invite link: back to it, to ask to join.
    const code = await unansweredInvite(user.id);
    if (code !== undefined) redirect(`/join/${code}`);
    const { pools, pool } = await loadLastPool(user.id);
    redirect(pools.length === 1 && pool ? poolHref(pool.poolId) : '/pools');
  }

  return <Landing googleEnabled={isGoogleEnabled()} />;
}
