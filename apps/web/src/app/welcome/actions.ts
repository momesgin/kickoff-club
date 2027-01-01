'use server';

import { completeOnboarding, updateEmailPreferences } from '@kickoff/db';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { validateWelcome, welcomeEmails } from '../../lib/onboarding/validate.ts';

import type { WelcomeResult } from '../../lib/onboarding/validate.ts';

export type WelcomeState = { errors: Extract<WelcomeResult, { ok: false }>['errors'] } | null;

/** Saves the first sign-in step. Re-checks everything: a server action is a public endpoint. */
export async function saveWelcome(_previous: WelcomeState, form: FormData): Promise<WelcomeState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  const result = validateWelcome(form);
  if (!result.ok) return { errors: result.errors };

  const { db } = database();
  const now = new Date();
  // First, so a failure here leaves the person on this page to try again.
  await updateEmailPreferences(db, { userId: user.id, changes: welcomeEmails(form), now });
  await completeOnboarding(db, { userId: user.id, ...result.value, now });
  redirect('/');
}
