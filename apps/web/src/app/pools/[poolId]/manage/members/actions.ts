'use server';

import {
  answerJoinRequest,
  handOverAdmin,
  listPlayerPools,
  removeMember,
  setCoAdmin,
} from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';

/**
 * The viewer's role in the pool, if they run it. The ids come from the page, so each action
 * checks again: a server action is a public endpoint.
 */
const roleIn = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find(
    (candidate) => candidate.poolId === poolId,
  );
  return pool && pool.role !== 'player' ? { user, role: pool.role } : null;
};

const membersPath = (poolId: string) => `/pools/${poolId}/manage/members`;

/** Approves or declines a join request. Admins and co-admins both may. */
export async function answerRequestAction(
  poolId: string,
  membershipId: string,
  approve: boolean,
): Promise<void> {
  if (!(await roleIn(poolId))) return;
  await answerJoinRequest(database().db, { poolId, membershipId, approve, now: new Date() });
  revalidatePath(membersPath(poolId));
}

const memberActions = z.enum(['make-co-admin', 'remove-co-admin', 'make-admin', 'remove']);

/**
 * One of the actions in a member's ⋮ sheet. Returns false when it didn't apply (no longer
 * allowed, or the member changed meanwhile); the page then shows the current state.
 */
export async function runMemberAction(
  poolId: string,
  membershipId: string,
  action: string,
): Promise<boolean> {
  const viewer = await roleIn(poolId);
  const parsed = memberActions.safeParse(action);
  if (!viewer || !parsed.success) return false;
  const { db } = database();
  const now = new Date();
  const input = { poolId, membershipId, now };

  let done = false;
  if (parsed.data === 'remove') {
    done = await removeMember(db, { ...input, by: viewer.role === 'admin' ? 'admin' : 'co_admin' });
  } else if (viewer.role === 'admin') {
    done =
      parsed.data === 'make-admin'
        ? await handOverAdmin(db, {
            poolId,
            fromUserId: viewer.user.id,
            toMembershipId: membershipId,
            now,
          })
        : await setCoAdmin(db, { ...input, coAdmin: parsed.data === 'make-co-admin' });
  }
  revalidatePath(membersPath(poolId));
  return done;
}
