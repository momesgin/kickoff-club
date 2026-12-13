'use server';

import { listPlayerPools, updatePoolDetails } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { poolNameSchema, prizeNoteSchema } from '../../../../../../lib/pools/settings.ts';

/** An error to show, `saved` once the change is stored (the row then closes), or nothing yet. */
export type DetailState = { readonly error: string } | { readonly saved: true } | null;

/** The admin of this pool, or null. A server action is public, so each one checks again. */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' ? user : null;
};

const saved = (poolId: string): DetailState => {
  // The name shows in the header and switcher on every pool page. Settings stays open: the row
  // that was edited closes and shows the new value (#239).
  revalidatePath(`/pools/${poolId}`, 'layout');
  return { saved: true };
};

/** Renames the pool. Bound to the pool; reads `name`. */
export async function savePoolName(
  poolId: string,
  _previous: DetailState,
  form: FormData,
): Promise<DetailState> {
  if (!(await adminOf(poolId))) return { error: 'Only the admin can rename the pool.' };
  const name = poolNameSchema.safeParse(form.get('name') ?? '');
  if (!name.success) return { error: name.error.issues[0]?.message ?? 'Check the name.' };
  await updatePoolDetails(database().db, { poolId, name: name.data, now: new Date() });
  return saved(poolId);
}

/** Changes or clears the prize note. Bound to the pool; reads `prizeNote`. */
export async function savePrizeNote(
  poolId: string,
  _previous: DetailState,
  form: FormData,
): Promise<DetailState> {
  if (!(await adminOf(poolId))) return { error: 'Only the admin can change the prize note.' };
  const note = prizeNoteSchema.safeParse(form.get('prizeNote') ?? '');
  if (!note.success) return { error: 'Keep the prize note to 120 characters.' };
  await updatePoolDetails(database().db, {
    poolId,
    prizeNote: note.data ?? null,
    now: new Date(),
  });
  return saved(poolId);
}
