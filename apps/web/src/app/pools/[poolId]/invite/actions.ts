'use server';

import { answerJoinRequest, cancelEmailInvite, isPoolAdmin } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { sendEmailInvites } from '../../../../lib/pools/email-invites.ts';
import { invitesSummary } from '../../../../lib/pools/invite.ts';

/**
 * Who may act on this pool's invites: its admins and co-admins. The pool id comes from the page,
 * so every action checks it again: a server action is a public endpoint.
 */
const requireAdmin = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  return (await isPoolAdmin(database().db, poolId, user.id)) ? user : null;
};

/** Approves or declines a join request. */
export async function answerRequestAction(
  poolId: string,
  membershipId: string,
  approve: boolean,
): Promise<void> {
  if (!(await requireAdmin(poolId))) return;
  await answerJoinRequest(database().db, { poolId, membershipId, approve, now: new Date() });
  revalidatePath(`/pools/${poolId}/invite`);
}

export type SendInvitesState = {
  readonly ok: boolean;
  readonly message: string;
  /** Bumps on every answer, so the form can clear its field after a send. */
  readonly at: number;
} | null;

/** Invites the addresses in the form by email. */
export async function sendInvitesAction(
  poolId: string,
  _previous: SendInvitesState,
  form: FormData,
): Promise<SendInvitesState> {
  const admin = await requireAdmin(poolId);
  const at = Date.now();
  if (!admin) return { ok: false, message: 'Only the pool’s admins can invite by email.', at };
  const input = form.get('emails');
  const result = await sendEmailInvites(
    admin,
    poolId,
    typeof input === 'string' ? input : '',
    new Date(),
  );
  if (result.status === 'invalid') return { ok: false, message: result.reason, at };
  if (result.status === 'rate-limited') {
    return { ok: false, message: 'That’s the most invites for today. Try again tomorrow.', at };
  }
  revalidatePath(`/pools/${poolId}/invite`);
  return { ok: result.failed === 0, message: invitesSummary(result), at };
}

/** Cancels an email invite that hasn't been used yet. */
export async function cancelInviteAction(poolId: string, inviteId: string): Promise<void> {
  if (!(await requireAdmin(poolId))) return;
  await cancelEmailInvite(database().db, { poolId, inviteId });
  revalidatePath(`/pools/${poolId}/invite`);
}
