'use server';

import { listPlayerPools } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { deletePoolAndTellPlayers } from '../../../../../lib/pools/delete-pool.ts';
import { poolNameMatches } from '../../../../../lib/pools/delete.ts';

/** An error to show, or nothing yet. A delete that works leaves the page. */
export type DeletePoolState = { readonly error: string } | null;

/** Deletes the pool and emails each player their recap. Bound to the pool; reads `name`. */
export async function deletePoolAction(
  poolId: string,
  _previous: DeletePoolState,
  form: FormData,
): Promise<DeletePoolState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  if (pool?.role !== 'admin') return { error: 'Only the admin can delete the league.' };
  const typed = form.get('name');
  if (typeof typed !== 'string' || !poolNameMatches(typed, pool.poolName)) {
    return { error: 'Type the league name exactly as it shows.' };
  }
  if (!(await deletePoolAndTellPlayers({ id: user.id, name: user.name }, poolId))) {
    return { error: 'Only the admin can delete the league.' };
  }
  // Every page that lists the player's pools (the switcher, Your pools) has changed.
  revalidatePath('/', 'layout');
  redirect('/leagues?deleted=1');
}
