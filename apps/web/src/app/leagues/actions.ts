'use server';

import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { parseInviteInput } from '../../lib/pools/invite.ts';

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
