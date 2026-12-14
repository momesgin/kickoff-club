import 'server-only';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { emailSender } from '../email.ts';
import { createBetterAuth, endSession, readCurrentUser } from './adapters/better-auth.ts';
import { findAppName } from './adapters/oauth.ts';

import type { BetterAuth } from './adapters/better-auth.ts';
import type { CurrentUser } from './session.ts';

let instance: BetterAuth | undefined;

/** The configured auth server, created on first use so builds don't need secrets. */
export const auth = (): BetterAuth => {
  if (!instance) {
    const { BETTER_AUTH_SECRET, appUrl, trustedOrigins, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } =
      env();
    instance = createBetterAuth({
      db: database().db,
      email: emailSender(),
      secret: BETTER_AUTH_SECRET,
      baseUrl: appUrl,
      trustedOrigins,
      // Locally, test players sign in often and their codes only print in the terminal.
      rateLimit: process.env.NODE_ENV === 'production',
      google:
        GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
          ? { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET }
          : undefined,
    });
  }
  return instance;
};

/** Whether the Google button should show. */
export const isGoogleEnabled = (): boolean => Boolean(env().GOOGLE_CLIENT_ID);

/** The signed-in person for the current request, or null. */
export const getCurrentUser = async (): Promise<CurrentUser | null> =>
  readCurrentUser(auth(), await headers());

/**
 * For pages that need a signed-in person: sends everyone else to sign in, and people who haven't
 * finished the first step to it.
 */
export const requireUser = async (): Promise<CurrentUser> => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  if (!user.onboarded) redirect('/welcome');
  return user;
};

export const signOutCurrentUser = async (): Promise<void> => {
  await endSession(auth(), await headers());
};

/** The name of the AI app asking for access (#48), or null if it isn't one we know. */
export const appNameFor = async (clientId: string): Promise<string | null> =>
  findAppName(auth(), clientId, await headers());
