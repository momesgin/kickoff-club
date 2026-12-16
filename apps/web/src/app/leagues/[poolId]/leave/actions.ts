'use server';

import { leavePool } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';

/** An error to show, or nothing yet. Leaving works and goes to Your pools. */
export type LeavePoolState = { readonly error: string } | null;

/** The player leaves the pool (#438). Bound to the pool. */
export async function leavePoolAction(
  poolId: string,
  _previous: LeavePoolState,
): Promise<LeavePoolState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const result = await leavePool(database().db, { poolId, userId: user.id, now: new Date() });
  if (result === 'admin') return { error: 'You run this league, so you can’t leave it.' };
  if (result === 'competition')
    return { error: 'You can’t leave this league until the season ends.' };
  if (result === 'not-member') return { error: 'You’re not in this league any more.' };
  // Every page that lists the player's pools (the switcher, Your pools) has changed.
  revalidatePath('/', 'layout');
  redirect('/leagues?left=1');
}
