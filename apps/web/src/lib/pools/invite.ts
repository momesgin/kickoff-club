import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

import type { PoolInvite } from '@kickoff/db';

const pickStyles: Record<PoolInvite['pickStyle'], string> = {
  score: 'Score picks',
  home_away: 'Home or Away',
};

/** "8 players · Premier League · Score picks" under the pool name. */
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
export const approver = (invite: PoolInvite): string => invite.adminName ?? 'the league admin';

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

/**
 * A WhatsApp share link with the invite text filled in; the admin picks the chat. On a phone or
 * tablet it uses the app's own `whatsapp://` link, which opens WhatsApp straight away: the web
 * link in a new tab did nothing there (#172). On a computer it stays the web link, which opens
 * WhatsApp Web or the desktop app.
 */
export const whatsAppShareUrl = (poolName: string, link: string, phone = false): string => {
  const text = encodeURIComponent(`Join ${poolName} on Kickoff Club: ${link}`);
  return phone ? `whatsapp://send?text=${text}` : `https://wa.me/?text=${text}`;
};

/**
 * True for a phone or tablet browser, from its user agent, where WhatsApp is an app. A Chromebook
 * can say "Android", so it counts as a computer. iPads that ask for desktop sites look like a Mac
 * and get the web link, which still works there.
 */
export const isPhoneBrowser = (userAgent: string): boolean =>
  !userAgent.includes('CrOS') && /Android|iPhone|iPad|iPod|Mobile/u.test(userAgent);

/** The rules a player agrees to by asking to join, one plain sentence each. */
export const inviteRules = (invite: PoolInvite): readonly string[] => {
  const points = `${String(invite.pointsPerCorrectPick)} ${
    invite.pointsPerCorrectPick === 1 ? 'point' : 'points'
  }`;
  return [
    ...(invite.pickStyle === 'score'
      ? [
          'Pick the score of every match',
          `${String(EXACT_SCORE_POINTS)} points for the exact score, ${String(RIGHT_RESULT_POINTS)} for the right result, 0 for a missed pick`,
        ]
      : [
          'Pick Home or Away for every match. A draw counts for the away team',
          `${points} per correct pick, 0 for a missed pick`,
        ]),
    `Picks lock at the first kickoff of each ${invite.roundLabel.toLocaleLowerCase('en-GB')}`,
    ...(invite.startsFromRound === null
      ? []
      : [`Counts from ${invite.roundLabel} ${String(invite.startsFromRound)}`]),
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

/** Most addresses one "Send invites" takes. */
export const MAX_EMAIL_INVITES = 20;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

/**
 * The addresses in what the admin typed or pasted: separated by commas, semicolons, spaces or new
 * lines, and also "Dan <dan@example.com>" as mail apps copy them. Lower case, each once.
 */
export const parseEmailList = (
  input: string,
): { readonly emails: readonly string[]; readonly invalid: readonly string[] } => {
  const emails = new Set<string>();
  const invalid: string[] = [];
  for (const part of input.split(/[,;\n]+/u)) {
    const text = part.trim();
    if (text === '') continue;
    const address = (/<([^>]+)>/u.exec(text)?.[1] ?? text).trim().toLowerCase();
    if (EMAIL.test(address) && address.length <= 254) emails.add(address);
    else {
      // "a@x.com b@y.com": spaces between addresses work too.
      const words = address.split(/\s+/u);
      if (words.length > 1 && words.every((word) => EMAIL.test(word))) {
        for (const word of words) emails.add(word);
      } else invalid.push(text);
    }
  }
  return { emails: [...emails], invalid };
};

/** What the admin reads after "Send invites", one short sentence per outcome. */
export const invitesSummary = (result: {
  readonly sent: number;
  readonly alreadyInvited: number;
  readonly alreadyMembers: number;
  readonly failed: number;
  readonly invalid: readonly string[];
}): string => {
  const people = (count: number) => `${String(count)} ${count === 1 ? 'person' : 'people'}`;
  return [
    result.sent > 0 && `Sent ${String(result.sent)} ${result.sent === 1 ? 'invite' : 'invites'}.`,
    result.alreadyInvited > 0 && `${people(result.alreadyInvited)} already had one.`,
    result.alreadyMembers > 0 &&
      `${people(result.alreadyMembers)} ${result.alreadyMembers === 1 ? 'is' : 'are'} already in the league.`,
    result.failed > 0 &&
      `${String(result.failed)} couldn’t be sent. Try ${result.failed === 1 ? 'it' : 'them'} again later.`,
    result.invalid.length > 0 && `Couldn’t read: ${result.invalid.join(', ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
};
