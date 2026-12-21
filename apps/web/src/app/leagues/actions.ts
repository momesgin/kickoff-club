'use server';

import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { poolHref } from '../../lib/pools/current.ts';
import { parseInviteInput } from '../../lib/pools/invite.ts';
import { joinPublic } from '../../lib/pools/public.ts';

export type OpenInviteState = { readonly error: string } | null;

/** Opens the invite behind a pasted link or code. The invite page checks the code itself. */
export async function openInviteAction(
  _previous: OpenInviteState,
  form: FormData,
): Promise<OpenInviteState> {
  if (!(await getCurrentUser())) redirect('/sign-in');
  const input = form.get('invite');
  const code = typeof input === 'string' ? parseInviteInput(input) : undefined;
  if (code === undefined) {
    return { error: 'Paste the whole invite link, or just the code at the end of it.' };
  }
  redirect(`/join/${code}`);
}

export type JoinPublicState = { readonly status: 'not-found' | 'rate-limited' | 'closed' } | null;

const POOL_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu;

/**
 * Joins a public league from search on the Leagues page (#530), then opens it. Only failures come
 * back to the button.
 */
export async function joinPublicLeagueAction(poolId: string): Promise<JoinPublicState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  if (!POOL_ID.test(poolId)) return { status: 'not-found' };

  const result = await joinPublic(poolId, user.id, new Date());
  if (result.status === 'joined' || result.status === 'member') redirect(poolHref(poolId));
  return { status: result.status };
}
