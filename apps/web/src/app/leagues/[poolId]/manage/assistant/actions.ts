'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { approveChange } from '../../../../../lib/assistant/approve.ts';
import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { logActivity } from '../../../../../lib/pools/log-activity.ts';

import type { Change } from '@kickoff/pool-actions';

/**
 * Approve on an assistant card, and Undo after it: both make a change and return the one that
 * undoes it. The change shows in the pool's Activity under the admin's name.
 */
export async function applyChangeAction(
  poolId: string,
  change: unknown,
): Promise<{ ok: true; undo: Change } | { ok: false; message: string }> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const result = await approveChange(
    { db: database().db, userId: user.id, now: () => new Date() },
    poolId,
    change,
  );
  if (!result.ok) return result;
  await logActivity(poolId, user.id, result.activity);
  // A new name shows across the pool's pages.
  revalidatePath(`/leagues/${poolId}`, 'layout');
  return { ok: true, undo: result.undo };
}
