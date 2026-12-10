'use server';

import { answerJoinRequest, isPoolAdmin } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';

/**
 * Approves or declines a join request. The ids come from the page but are checked again here: a
 * server action is a public endpoint, so only the pool's admins can answer its requests.
 */
export async function answerRequestAction(
  poolId: string,
  membershipId: string,
  approve: boolean,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const { db } = database();
  if (!(await isPoolAdmin(db, poolId, user.id))) return;
  await answerJoinRequest(db, { poolId, membershipId, approve, now: new Date() });
  revalidatePath(`/pools/${poolId}/invite`);
}
