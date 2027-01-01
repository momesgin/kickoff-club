import 'server-only';

import {
  consumeRequestLimit,
  findEmailInviteFor,
  findMembershipStatus,
  findPoolInvite,
  requestToJoin,
} from '@kickoff/db';
import { cookies } from 'next/headers';

import { database } from '../db.ts';
import { inviteCookie, looksLikeInviteCode } from './invite.ts';

import type { JoinRequestResult, PoolInvite } from '@kickoff/db';

/** Where a signed-in visitor stands with the pool behind an invite link. */
export type JoinState =
  | { readonly kind: 'gone' }
  | { readonly kind: 'member'; readonly invite: PoolInvite }
  | { readonly kind: 'pending'; readonly invite: PoolInvite }
  /** The pool's season is over, so nobody new can join. */
  | { readonly kind: 'closed'; readonly invite: PoolInvite }
  /** Invited by email: joining needs no approval. */
  | { readonly kind: 'invited'; readonly invite: PoolInvite }
  /** A public league: anyone joins at once (#529). */
  | { readonly kind: 'public'; readonly invite: PoolInvite }
  /** The invite link lets new players in at once (#713). */
  | { readonly kind: 'link'; readonly invite: PoolInvite }
  /** The admin approves: the league asks for it, or this person was in or declined before. */
  | { readonly kind: 'open'; readonly invite: PoolInvite };

export const loadJoinState = async (code: string, userId: string): Promise<JoinState> => {
  const { db } = database();
  const invite = looksLikeInviteCode(code) ? await findPoolInvite(db, code) : null;
  if (!invite) return { kind: 'gone' };
  const [status, emailInvite] = await Promise.all([
    findMembershipStatus(db, invite.poolId, userId),
    findEmailInviteFor(db, invite.poolId, userId),
  ]);
  if (status === 'active') return { kind: 'member', invite };
  if (invite.seasonOver) return { kind: 'closed', invite };
  if (emailInvite !== undefined) return { kind: 'invited', invite };
  if (invite.isPublic) return { kind: 'public', invite };
  if (status === 'pending') return { kind: 'pending', invite };
  if (status === undefined && !invite.needsApproval) return { kind: 'link', invite };
  return { kind: 'open', invite };
};

/**
 * The invite a person was looking at before they signed in, if they still have to answer it.
 * Once they have asked (or are in), the cookie stops steering them, so it never traps anyone.
 */
export const unansweredInvite = async (userId: string): Promise<string | undefined> => {
  const code = (await cookies()).get(inviteCookie)?.value;
  if (code === undefined) return undefined;
  const state = await loadJoinState(code, userId);
  return ['open', 'invited', 'public', 'link'].includes(state.kind) ? code : undefined;
};

/**
 * Ten asks an hour per person: plenty for real use, and no way to flood an admin's list. Joining
 * a league like EPL counts against it too (#450).
 */
export const JOIN_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

export type AskToJoinResult = JoinRequestResult | { readonly status: 'rate-limited' };

export const askToJoin = async (
  code: string,
  userId: string,
  now: Date,
): Promise<AskToJoinResult> => {
  if (!looksLikeInviteCode(code)) return { status: 'not-found' };
  const { db } = database();
  if (!(await consumeRequestLimit(db, `join:${userId}`, JOIN_LIMIT, now))) {
    return { status: 'rate-limited' };
  }
  return requestToJoin(db, { inviteCode: code, userId, now });
};
