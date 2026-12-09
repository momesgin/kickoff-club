import type { PoolInvite } from '@kickoff/db';

const pickStyles: Record<PoolInvite['pickStyle'], string> = {
  home_away: 'Home or Away',
  home_draw_away: 'Home, Draw or Away',
};

/** "8 players · Premier League · Home, Draw or Away" under the pool name. */
export const inviteMeta = (invite: PoolInvite): string =>
  [
    `${String(invite.playerCount)} ${invite.playerCount === 1 ? 'player' : 'players'}`,
    invite.competitionName,
    pickStyles[invite.pickStyle],
  ].join(' · ');

/** "Dan P invited you to", or a neutral line when the pool has no active admin. */
export const inviteLead = (invite: PoolInvite): string =>
  invite.adminName ? `${invite.adminName} invited you to` : "You're invited to";

/** Who approves the join request, for the body text. */
export const approver = (invite: PoolInvite): string => invite.adminName ?? 'the pool admin';

/**
 * Invite codes are URL-safe random strings (see seedPool). Anything else is not worth a database
 * round trip, and the length cap keeps silly URLs out of the query.
 */
export const looksLikeInviteCode = (code: string): boolean => /^[\w-]{1,64}$/u.test(code);
