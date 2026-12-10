import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../lib/auth/server.ts';
import { loadCurrentPool } from '../lib/pools/server.ts';
import { Landing } from './_landing/Landing.tsx';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user && !user.onboarded) redirect('/welcome');
  // A player in one pool starts on their picks; anyone else picks a pool first. The landing page
  // is for people who aren't signed in.
  if (user) {
    const { pools } = await loadCurrentPool(user.id);
    redirect(pools.length === 1 ? '/picks' : '/pools');
  }

  return <Landing googleEnabled={isGoogleEnabled()} />;
}
