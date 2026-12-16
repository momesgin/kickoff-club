'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { poolHref } from '../../lib/pools/current.ts';
import { parseInviteInput } from '../../lib/pools/invite.ts';
import { joinLeague } from '../../lib/pools/join.ts';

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

export type JoinLeagueState = { readonly error: string } | null;

/** Joins a league that Kickoff Club runs, like EPL, at once (#450). Bound to the league. */
export async function joinLeagueAction(
  poolId: string,
  _previous: JoinLeagueState,
): Promise<JoinLeagueState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const result = await joinLeague(poolId, user.id, new Date());
  if (result === 'rate-limited') {
    return { error: 'That’s a lot of requests in a short time. Try again in an hour.' };
  }
  if (result === 'closed') return { error: 'This season is over, so nobody new can join.' };
  if (result === 'not-found') return { error: 'This league isn’t open to join.' };
  // Every page that lists the player's leagues has changed.
  revalidatePath('/', 'layout');
  redirect(poolHref(poolId));
}
