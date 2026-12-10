'use server';

import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { createPoolFor } from '../../../lib/pools/create.ts';

export type CreatePoolState =
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'season-closed' }
  | { readonly status: 'rate-limited' }
  | { readonly status: 'signed-out' };

/**
 * Creates a pool from the form, then opens its Invite players page: a new pool's first job is
 * getting people in. Only failures come back to the form.
 */
export async function createPoolAction(input: unknown): Promise<CreatePoolState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };
  const result = await createPoolFor(database().db, user.id, input, new Date());
  if (result.status !== 'created') return result;
  redirect(`/pools/${result.poolId}/invite`);
}
