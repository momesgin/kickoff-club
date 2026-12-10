'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../lib/auth/server.ts';
import { poolHref } from '../../../lib/pools/current.ts';
import { inviteCookie } from '../../../lib/pools/invite.ts';
import { askToJoin } from '../../../lib/pools/join.ts';

export type AskToJoinState = { readonly status: 'not-found' | 'rate-limited' } | null;

/**
 * Asks to join the pool behind the invite code. Succeeding reloads the invite page, which then
 * shows the request waiting; only failures come back to the button.
 */
export async function askToJoinAction(
  code: string,
  claimMembershipId?: string,
): Promise<AskToJoinState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');

  // Only a well-formed id reaches the database; the query checks it belongs to this pool.
  const claim = z.uuid().safeParse(claimMembershipId);
  const result = await askToJoin(code, user.id, claim.success ? claim.data : undefined, new Date());
  if (result.status === 'not-found' || result.status === 'rate-limited') return result;

  // Answered: `/` stops sending them back here.
  (await cookies()).delete(inviteCookie);
  redirect(
    result.status === 'member' || result.status === 'joined'
      ? poolHref(result.poolId)
      : `/join/${code}`,
  );
}
