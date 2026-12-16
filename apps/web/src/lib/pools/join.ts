import 'server-only';

import {
  consumeRequestLimit,
  findEmailInviteFor,
  findMembershipStatus,
  findPoolInvite,
  joinCompetitionLeague,
  requestToJoin,
} from '@kickoff/db';
import { cookies } from 'next/headers';

import { database } from '../db.ts';
import { inviteCookie, looksLikeInviteCode } from './invite.ts';

import type { JoinCompetitionLeagueResult, JoinRequestResult, PoolInvite } from '@kickoff/db';

/** Where a signed-in visitor stands with the pool behind an invite link. */
export type JoinState =
  | { readonly kind: 'gone' }
  | { readonly kind: 'member'; readonly invite: PoolInvite }
  | { readonly kind: 'pending'; readonly invite: PoolInvite }
  /** The pool's season is over, so nobody new can join. */
  | { readonly kind: 'closed'; readonly invite: PoolInvite }
  /** Invited by email: joining needs no approval. */
  | { readonly kind: 'invited'; readonly invite: PoolInvite }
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
  if (status === 'pending') return { kind: 'pending', invite };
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
  return state.kind === 'open' || state.kind === 'invited' ? code : undefined;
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

/**
 * Joins a league that Kickoff Club runs, like EPL, with one tap and no approval (#450). It shares
 * the join limit with asking to join by invite.
 */
export const joinLeague = async (
  poolId: string,
  userId: string,
  now: Date,
): Promise<JoinCompetitionLeagueResult | 'rate-limited'> => {
  const { db } = database();
  if (!(await consumeRequestLimit(db, `join:${userId}`, JOIN_LIMIT, now))) return 'rate-limited';
  return joinCompetitionLeague(db, { poolId, userId, now });
};
