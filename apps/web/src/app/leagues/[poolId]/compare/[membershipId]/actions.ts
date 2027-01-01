'use server';

import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../lib/auth/server.ts';
import { loadCompareView } from '../../../../../lib/compare/load.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';

import type { CompareView } from '../../../../../lib/compare/view.ts';

/**
 * You against another player, for the popup over the table (#709). A server action is a public
 * endpoint, so like the page it only answers for a league the player is in.
 */
export async function compareAction(
  poolId: string,
  membershipId: string,
): Promise<CompareView | null> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const { pool } = await loadPool(user.id, poolId);
  return loadCompareView(user, pool, membershipId);
}
