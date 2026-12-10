import 'server-only';

import {
  consumeRequestLimit,
  findEmailInviteFor,
  findMyRequest,
  listClaimablePlaceholders,
  findPoolInvite,
  requestToJoin,
} from '@kickoff/db';
import { cookies } from 'next/headers';

import { database } from '../db.ts';
import { inviteCookie, looksLikeInviteCode } from './invite.ts';

import type { JoinRequestResult, PoolInvite } from '@kickoff/db';

/** A row from the pool's imported table that the visitor can say is them. */
export interface Claimable {
  readonly membershipId: string;
  /** "Mo M · 41 pts". */
  readonly label: string;
}

/** Where a signed-in visitor stands with the pool behind an invite link. */
export type JoinState =
  | { readonly kind: 'gone' }
  | { readonly kind: 'member'; readonly invite: PoolInvite }
  | {
      readonly kind: 'pending';
      readonly invite: PoolInvite;
      /** The imported row they asked to take over. */
      readonly claimName: string | null;
    }
  /** Invited by email: joining needs no approval (unless they claim an imported row). */
  | {
      readonly kind: 'invited';
      readonly invite: PoolInvite;
      readonly claimable: readonly Claimable[];
    }
  | {
      readonly kind: 'open';
      readonly invite: PoolInvite;
      readonly claimable: readonly Claimable[];
    };

const points = (total: number | null) => `${String(total ?? 0)} ${total === 1 ? 'pt' : 'pts'}`;

export const loadJoinState = async (code: string, userId: string): Promise<JoinState> => {
  const { db } = database();
  const invite = looksLikeInviteCode(code) ? await findPoolInvite(db, code) : null;
  if (!invite) return { kind: 'gone' };
  const [request, emailInvite] = await Promise.all([
    findMyRequest(db, invite.poolId, userId),
    findEmailInviteFor(db, invite.poolId, userId),
  ]);
  if (request?.status === 'active') return { kind: 'member', invite };
  if (request?.status === 'pending' && (emailInvite === undefined || request.claimName !== null)) {
    return { kind: 'pending', invite, claimName: request.claimName };
  }
  // Someone who played here before already has their own row, with its points.
  const placeholders = request ? [] : await listClaimablePlaceholders(db, invite.poolId);
  const claimable = placeholders
    .flatMap(({ membershipId, name, totalPoints }) =>
      name === null ? [] : [{ membershipId, name, label: `${name} · ${points(totalPoints)}` }],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))
    .map(({ membershipId, label }) => ({ membershipId, label }));
  return { kind: emailInvite === undefined ? 'open' : 'invited', invite, claimable };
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

/** Ten asks an hour per person: plenty for real use, and no way to flood an admin's list. */
const JOIN_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

export type AskToJoinResult = JoinRequestResult | { readonly status: 'rate-limited' };

export const askToJoin = async (
  code: string,
  userId: string,
  claimMembershipId: string | undefined,
  now: Date,
): Promise<AskToJoinResult> => {
  if (!looksLikeInviteCode(code)) return { status: 'not-found' };
  const { db } = database();
  if (!(await consumeRequestLimit(db, `join:${userId}`, JOIN_LIMIT, now))) {
    return { status: 'rate-limited' };
  }
  return requestToJoin(db, {
    inviteCode: code,
    userId,
    ...(claimMembershipId !== undefined && { claimMembershipId }),
    now,
  });
};
