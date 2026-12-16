'use server';

import { listPlayerPools, removePoolLogo, savePoolLogo } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../../lib/db.ts';
import { finishedMessage, isPoolFinished } from '../../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../../lib/pools/log-activity.ts';
import { checkLogoBytes } from '../../../../../../../lib/pools/team-logos.ts';

export type PoolLogoResult = { readonly error: string } | null;

/** The admin of this pool, or null. A server action is public, so each one checks again. */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' ? user : null;
};

/** The logo shows on Your pools and in Settings, so those pages draw again. */
const refresh = (poolId: string) => {
  revalidatePath(`/leagues/${poolId}`, 'layout');
  revalidatePath('/leagues');
};

/** Saves the pool's logo. Bound to the pool; reads `logo`, a small PNG or WebP the browser drew. */
export async function saveLogo(poolId: string, form: FormData): Promise<PoolLogoResult> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can change the league image.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const file = form.get('logo');
  if (!file || typeof file === 'string') return { error: 'Pick an image first.' };
  const image = new Uint8Array(await file.arrayBuffer());
  const contentType = checkLogoBytes(image);
  if (!contentType) return { error: 'That image couldn’t be used. Try another one.' };
  await savePoolLogo(database().db, {
    poolId,
    uploadedBy: admin.id,
    image,
    contentType,
    now: new Date(),
  });
  await logActivity(poolId, admin.id, { kind: 'pool_logo_changed', reset: false });
  refresh(poolId);
  return null;
}

/** Takes the pool's picture off, so it shows its competition's trophy again. Bound to the pool. */
export async function resetLogo(poolId: string): Promise<PoolLogoResult> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can change the league image.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  await removePoolLogo(database().db, poolId);
  await logActivity(poolId, admin.id, { kind: 'pool_logo_changed', reset: true });
  refresh(poolId);
  return null;
}
