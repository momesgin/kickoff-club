import 'server-only';

import {
  addEmailInvites,
  cancelEmailInvite,
  consumeRequestLimit,
  findInviteCode,
  findPoolInvite,
  listEmailInvites,
} from '@kickoff/db';
import { describeEmailError, poolInviteEmail } from '@kickoff/email';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { emailSender } from '../email.ts';
import { inviteUrl, MAX_EMAIL_INVITES, parseEmailList } from './invite.ts';

export type SendInvitesResult =
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'rate-limited' }
  | {
      readonly status: 'sent';
      readonly sent: number;
      readonly alreadyInvited: number;
      readonly alreadyMembers: number;
      readonly failed: number;
      readonly invalid: readonly string[];
    };

/**
 * Five batches a day per admin, so at most 100 emails: the invites go out from our address, and
 * the limit keeps it from becoming a way to mail strangers.
 */
const SEND_LIMIT = { limit: 5, windowMs: 24 * 60 * 60 * 1000 };

/**
 * Invites the addresses an admin typed, then emails each new one. An email that fails to send
 * cancels its invite again, so the admin can retry it. Callers check the admin runs the pool.
 */
export const sendEmailInvites = async (
  admin: { readonly id: string; readonly name: string },
  poolId: string,
  input: string,
  now: Date,
): Promise<SendInvitesResult> => {
  const { emails, invalid } = parseEmailList(input);
  if (emails.length === 0) {
    return {
      status: 'invalid',
      reason: invalid.length > 0 ? 'Those don’t look like email addresses.' : 'Enter an address.',
    };
  }
  if (emails.length > MAX_EMAIL_INVITES) {
    return {
      status: 'invalid',
      reason: `Up to ${String(MAX_EMAIL_INVITES)} addresses at a time.`,
    };
  }

  const { db } = database();
  const code = await findInviteCode(db, poolId);
  const pool = code === undefined ? null : await findPoolInvite(db, code);
  if (code === undefined || !pool) return { status: 'invalid', reason: 'This league is gone.' };
  if (pool.seasonOver) {
    return {
      status: 'invalid',
      reason: 'The season is over, so the league can’t take new players.',
    };
  }
  if (!(await consumeRequestLimit(db, `email-invites:${admin.id}`, SEND_LIMIT, now))) {
    return { status: 'rate-limited' };
  }

  const added = await addEmailInvites(db, { poolId, emails, invitedBy: admin.id, now });
  const sender = emailSender();
  const joinUrl = inviteUrl(env().appUrl, code);
  const results = await Promise.allSettled(
    added.invited.map(async (to) => {
      await sender.send(
        await poolInviteEmail({
          to,
          inviterName: admin.name,
          poolName: pool.poolName,
          competition: `${pool.competitionName} ${pool.seasonName}`,
          roundWord: pool.roundLabel.toLocaleLowerCase('en-GB'),
          joinUrl,
        }),
      );
    }),
  );

  const failedEmails = added.invited.filter((_, index) => results[index]?.status === 'rejected');
  if (failedEmails.length > 0) {
    const reasons = results.flatMap((result) =>
      result.status === 'rejected' ? [describeEmailError(result.reason)] : [],
    );
    // describeEmailError never quotes an address: other errors give their name only.
    console.error(
      `League invites not sent (${String(failedEmails.length)} of ${String(added.invited.length)}):`,
      [...new Set(reasons)].join('; '),
    );
    const open = await listEmailInvites(db, poolId);
    await Promise.all(
      open
        .filter((invite) => failedEmails.includes(invite.email))
        .map((invite) => cancelEmailInvite(db, { poolId, inviteId: invite.id })),
    );
  }

  return {
    status: 'sent',
    sent: added.invited.length - failedEmails.length,
    alreadyInvited: added.alreadyInvited.length,
    alreadyMembers: added.alreadyMembers.length,
    failed: failedEmails.length,
    invalid,
  };
};
