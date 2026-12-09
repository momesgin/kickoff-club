import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../lib/auth/server.ts';
import { Landing } from './_landing/Landing.tsx';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user && !user.onboarded) redirect('/welcome');
  // Signed-in players start on their picks; the landing page is for everyone else.
  if (user) redirect('/picks');

  return <Landing googleEnabled={isGoogleEnabled()} />;
}
