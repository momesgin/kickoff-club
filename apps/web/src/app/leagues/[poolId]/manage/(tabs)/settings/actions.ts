'use server';

import { isCompetitionName, listPlayerPools, updatePoolDetails } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { COMPETITION_NAME } from '../../../../../../lib/pools/create.ts';
import { finishedMessage, isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../lib/pools/log-activity.ts';
import { poolNameSchema, prizeNoteSchema } from '../../../../../../lib/pools/settings.ts';

/** An error to show, `saved` once the change is stored (the row then closes), or nothing yet. */
export type DetailState = { readonly error: string } | { readonly saved: true } | null;

/** The admin of this pool, or null. A server action is public, so each one checks again. */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' ? { ...user, poolKind: pool.poolKind } : null;
};

const saved = (poolId: string): DetailState => {
  // The name shows in the header and switcher on every pool page. Settings stays open: the row
  // that was edited closes and shows the new value (#239).
  revalidatePath(`/leagues/${poolId}`, 'layout');
  return { saved: true };
};

/** Renames the pool. Bound to the pool; reads `name`. */
export async function savePoolName(
  poolId: string,
  _previous: DetailState,
  form: FormData,
): Promise<DetailState> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can rename the league.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const name = poolNameSchema.safeParse(form.get('name') ?? '');
  if (!name.success) return { error: name.error.issues[0]?.message ?? 'Check the name.' };
  if (await isCompetitionName(database().db, name.data)) return { error: COMPETITION_NAME };
  await updatePoolDetails(database().db, { poolId, name: name.data, now: new Date() });
  await logActivity(poolId, admin.id, { kind: 'pool_renamed', name: name.data });
  return saved(poolId);
}

/** Changes or clears the prize note. Bound to the pool; reads `prizeNote`. */
export async function savePrizeNote(
  poolId: string,
  _previous: DetailState,
  form: FormData,
): Promise<DetailState> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can change the prize note.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const note = prizeNoteSchema.safeParse(form.get('prizeNote') ?? '');
  if (!note.success) return { error: 'Keep the prize note to 120 characters.' };
  await updatePoolDetails(database().db, {
    poolId,
    prizeNote: note.data ?? null,
    now: new Date(),
  });
  await logActivity(poolId, admin.id, { kind: 'prize_note_changed', note: note.data ?? null });
  return saved(poolId);
}

const whoCanJoinSchema = z.enum(['private', 'approval', 'public']);

/** `private` lets in anyone with the invite; `approval` is private too, and the admin approves. */
export type WhoCanJoin = z.infer<typeof whoCanJoinSchema>;

/**
 * Sets who can join the league (#531, #713). Bound to the pool; reads `visibility`. Players
 * already in stay in either way; EPL has no such setting.
 */
export async function saveVisibility(
  poolId: string,
  _previous: DetailState,
  form: FormData,
): Promise<DetailState> {
  const admin = await adminOf(poolId);
  if (admin?.poolKind !== 'private') {
    return { error: 'Only the admin can change who can join.' };
  }
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const choice = whoCanJoinSchema.safeParse(form.get('visibility'));
  if (!choice.success) return { error: 'Pick who can join.' };
  await updatePoolDetails(database().db, {
    poolId,
    visibility: choice.data === 'public' ? 'public' : 'private',
    joinApproval: choice.data === 'approval',
    now: new Date(),
  });
  return saved(poolId);
}
