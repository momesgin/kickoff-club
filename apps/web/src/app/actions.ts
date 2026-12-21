'use server';

import { redirect } from 'next/navigation';

import { signOutCurrentUser } from '../lib/auth/server.ts';

export async function signOut(): Promise<void> {
  await signOutCurrentUser();
  // The landing page, as for anyone who isn't signed in (#548).
  redirect('/');
}
