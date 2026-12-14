'use server';

import {
  deleteAccount,
  disconnectApp,
  renameUser,
  setTimeZone,
  updateEmailPreferences,
} from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireUser, signOutCurrentUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { parseName, parseTimeZone } from '../../lib/onboarding/validate.ts';
import { parseEmailChanges } from '../../lib/profile/preferences.ts';

// Every action here works on the signed-in person only. Server actions are public endpoints, so
// each one checks the session and the input itself.

/** Saves one email switch or the reminder choice. Unknown fields are ignored. */
export async function saveEmailPreferences(input: unknown): Promise<void> {
  const user = await requireUser();
  await updateEmailPreferences(database().db, {
    userId: user.id,
    changes: parseEmailChanges(input),
    now: new Date(),
  });
  revalidatePath('/profile');
}

export type FieldState = { readonly error: string } | { readonly saved: true } | null;

export async function saveName(_previous: FieldState, form: FormData): Promise<FieldState> {
  const user = await requireUser();
  const name = parseName(form.get('name'));
  if (!name.ok) return { error: name.error };
  await renameUser(database().db, { userId: user.id, name: name.value, now: new Date() });
  revalidatePath('/profile');
  return { saved: true };
}

export async function saveTimeZone(_previous: FieldState, form: FormData): Promise<FieldState> {
  const user = await requireUser();
  const timeZone = parseTimeZone(form.get('timeZone'));
  if (!timeZone.ok) return { error: timeZone.error };
  await setTimeZone(database().db, { userId: user.id, timeZone: timeZone.value, now: new Date() });
  revalidatePath('/profile');
  return { saved: true };
}

/** Disconnects an AI app from this person's account (#48). It stops working straight away. */
export async function disconnectMyApp(form: FormData): Promise<void> {
  const user = await requireUser();
  const clientId = form.get('clientId');
  if (typeof clientId !== 'string' || clientId === '') return;
  await disconnectApp(database().db, { userId: user.id, clientId, now: new Date() });
  revalidatePath('/profile', 'layout');
}

export type DeleteState = { soleAdminOf: readonly string[] } | null;

/** Deletes the account and everything in it, then signs this browser out. */
export async function deleteMyAccount(_previous: DeleteState): Promise<DeleteState> {
  const user = await requireUser();
  const result = await deleteAccount(database().db, user.id);
  if (!result.deleted) return { soleAdminOf: result.soleAdminOf };
  // Deleting the account removed every session row; signing out now clears this browser's
  // cookie (the library tolerates the row being gone already).
  await signOutCurrentUser();
  redirect('/');
}
