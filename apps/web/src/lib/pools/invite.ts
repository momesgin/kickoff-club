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

/** "Run by Dan P · 8 players · Premier League 2026/27", under the pool name once signed in. */
export const invitePreviewMeta = (invite: PoolInvite): string =>
  [
    ...(invite.adminName ? [`Run by ${invite.adminName}`] : []),
    `${String(invite.playerCount)} ${invite.playerCount === 1 ? 'player' : 'players'}`,
    `${invite.competitionName} ${invite.seasonName}`,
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

/** Remembers an invite while its visitor signs in, so they come back to it afterwards. */
export const inviteCookie = 'kc-invite';
/** An hour: long enough to find the code email or finish Google, short enough to forget. */
export const inviteCookieMaxAge = 60 * 60;

const JOIN_PAGE = /^\/join\/([\w-]{1,64})\/?$/u;

/** The invite code a path opens (`/join/<code>`), for the cookie; undefined anywhere else. */
export const inviteCodeInPath = (pathname: string): string | undefined =>
  JOIN_PAGE.exec(pathname)?.[1];

/**
 * The code in whatever the player pasted: the whole invite link (with or without `https://`, from
 * any host, since previews and the live app have different ones) or the bare code.
 */
export const parseInviteInput = (input: string): string | undefined => {
  const text = input.trim();
  const fromLink = /(?:^|\/)join\/([\w-]{1,64})\/?(?:[?#].*)?$/u.exec(text)?.[1];
  const code = fromLink ?? text;
  return looksLikeInviteCode(code) ? code : undefined;
};

/** The link the admin shares. */
export const inviteUrl = (appUrl: string, code: string): string =>
  new URL(`/join/${code}`, appUrl).toString();

/** A WhatsApp share link with the invite text filled in; the admin picks the chat. */
export const whatsAppShareUrl = (poolName: string, link: string): string =>
  `https://wa.me/?text=${encodeURIComponent(`Join ${poolName} on Kickoff Club: ${link}`)}`;

/** The rules a player agrees to by asking to join, one plain sentence each. */
export const inviteRules = (invite: PoolInvite): readonly string[] => {
  const points = `${String(invite.pointsPerCorrectPick)} ${
    invite.pointsPerCorrectPick === 1 ? 'point' : 'points'
  }`;
  return [
    invite.pickStyle === 'home_draw_away'
      ? 'Pick Home, Draw or Away for every match'
      : 'Pick Home or Away for every match. A draw counts for the away team',
    `${points} per correct pick, 0 for a missed pick`,
    `Picks lock at the first kickoff of each ${invite.roundLabel.toLocaleLowerCase('en-GB')}`,
    ...(invite.prizeNote ? [`Prize: “${invite.prizeNote}”`] : []),
  ];
};

/**
 * "s•••@gmail.com": enough for an admin to tell two people with the same name apart, without
 * handing them the address. The domain stays, since it says little on its own.
 */
export const maskEmail = (email: string): string => {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '•••';
  const first = Array.from(email.slice(0, at))[0] ?? '';
  return `${first}•••${email.slice(at)}`;
};
