import { describe, expect, it } from 'vitest';

import {
  approver,
  inviteCodeInPath,
  inviteLead,
  inviteMeta,
  invitePreviewMeta,
  inviteRules,
  invitesSummary,
  inviteUrl,
  isPhoneBrowser,
  looksLikeInviteCode,
  maskEmail,
  parseEmailList,
  parseInviteInput,
  whatsAppShareUrl,
} from './invite.ts';

import type { PoolInvite } from '@kickoff/db';

const invite: PoolInvite = {
  poolId: '0b8a6f0e-6d8e-4c1a-9a51-2f6a3b9d7c10',
  poolName: 'Office League',
  adminName: 'Dan P',
  playerCount: 8,
  competitionName: 'Premier League',
  seasonName: '2026/27',
  roundLabel: 'Matchweek',
  startsFromRound: null,
  pickStyle: 'score',
  pointsPerCorrectPick: 1,
  prizeNote: '£10 each, winner takes all',
  competitionSlug: 'premier-league',
  logoVersion: null,
  seasonOver: false,
  isPublic: false,
  needsApproval: true,
};

describe('invite text', () => {
  it('describes the league in one line', () => {
    expect(inviteMeta(invite)).toBe('8 players · Premier League · Score picks');
    expect(inviteMeta({ ...invite, playerCount: 1, pickStyle: 'home_away' })).toBe(
      '1 player · Premier League · Home or Away',
    );
  });

  it('says who runs the league once signed in', () => {
    expect(invitePreviewMeta(invite)).toBe('Run by Dan P · 8 players · Premier League 2026/27');
    expect(invitePreviewMeta({ ...invite, adminName: null, playerCount: 1 })).toBe(
      '1 player · Premier League 2026/27',
    );
  });

  it('names the admin, or stays neutral without one', () => {
    expect(inviteLead(invite)).toBe('Dan P invited you to');
    expect(approver(invite)).toBe('Dan P');
    expect(inviteLead({ ...invite, adminName: null })).toBe("You're invited to");
    expect(approver({ ...invite, adminName: null })).toBe('the league admin');
  });

  it('only accepts URL-safe codes', () => {
    expect(looksLikeInviteCode('pP3x_-9QkR2mZ8w1Aa0bCd')).toBe(true);
    expect(looksLikeInviteCode('')).toBe(false);
    expect(looksLikeInviteCode('../etc')).toBe(false);
    expect(looksLikeInviteCode('a'.repeat(65))).toBe(false);
  });
});

describe('invite links', () => {
  it('finds the code on the join page only', () => {
    expect(inviteCodeInPath('/join/K2P9-office')).toBe('K2P9-office');
    expect(inviteCodeInPath('/join/K2P9-office/')).toBe('K2P9-office');
    expect(inviteCodeInPath('/join')).toBeUndefined();
    expect(inviteCodeInPath('/join/a/b')).toBeUndefined();
    expect(inviteCodeInPath('/leagues/join/abc')).toBeUndefined();
  });

  it('reads a pasted link or a bare code', () => {
    expect(parseInviteInput('https://kickoff-club.vercel.app/join/abc_123')).toBe('abc_123');
    expect(parseInviteInput('  kickoff.club/join/abc-123?utm=x ')).toBe('abc-123');
    expect(parseInviteInput('abc-123')).toBe('abc-123');
    expect(parseInviteInput('not a code')).toBeUndefined();
    expect(parseInviteInput('')).toBeUndefined();
  });

  it('builds the shared link and the WhatsApp message', () => {
    const link = inviteUrl('https://kickoff-club.vercel.app', 'abc');
    expect(link).toBe('https://kickoff-club.vercel.app/join/abc');
    expect(whatsAppShareUrl('Sunday & Co', link)).toBe(
      'https://wa.me/?text=Join%20Sunday%20%26%20Co%20on%20Kickoff%20Club%3A%20https%3A%2F%2Fkickoff-club.vercel.app%2Fjoin%2Fabc',
    );
  });

  it('opens the WhatsApp app on a phone (#172)', () => {
    const link = inviteUrl('https://kickoff-club.vercel.app', 'abc');
    expect(whatsAppShareUrl('Sunday & Co', link, true)).toBe(
      'whatsapp://send?text=Join%20Sunday%20%26%20Co%20on%20Kickoff%20Club%3A%20https%3A%2F%2Fkickoff-club.vercel.app%2Fjoin%2Fabc',
    );
  });

  it('tells phones and tablets from computers', () => {
    const iPhone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    const android =
      'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
    const mac =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    const chromebook =
      'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(isPhoneBrowser(iPhone)).toBe(true);
    expect(isPhoneBrowser(android)).toBe(true);
    expect(isPhoneBrowser(mac)).toBe(false);
    expect(isPhoneBrowser(chromebook)).toBe(false);
    expect(isPhoneBrowser('')).toBe(false);
  });

  it('says which round a league that starts later counts from (#661)', () => {
    expect(inviteRules({ ...invite, startsFromRound: 24 })).toContain('Counts from Matchweek 24');
  });

  it('spells out the rules', () => {
    expect(inviteRules(invite)).toEqual([
      'Pick the score of every match',
      '3 points for the exact score, 1 for the right result, 0 for a missed pick',
      'Picks lock at the first kickoff of each matchweek',
      'Prize: “£10 each, winner takes all”',
    ]);
    expect(
      inviteRules({ ...invite, pickStyle: 'home_away', pointsPerCorrectPick: 2, prizeNote: null }),
    ).toEqual([
      'Pick Home or Away for every match. A draw counts for the away team',
      '2 points per correct pick, 0 for a missed pick',
      'Picks lock at the first kickoff of each matchweek',
    ]);
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain only', () => {
    expect(maskEmail('sam.taylor@gmail.com')).toBe('s•••@gmail.com');
    expect(maskEmail('é@x.org')).toBe('é•••@x.org');
    expect(maskEmail('broken')).toBe('•••');
  });
});

describe('parseEmailList', () => {
  it('reads pasted lists in the usual shapes', () => {
    expect(
      parseEmailList('Dan@Example.com, sara@example.com;\nKim <kim@example.org>\na@x.io b@y.io'),
    ).toEqual({
      emails: ['dan@example.com', 'sara@example.com', 'kim@example.org', 'a@x.io', 'b@y.io'],
      invalid: [],
    });
  });

  it('keeps each address once and reports what it could not read', () => {
    expect(parseEmailList('dan@example.com, DAN@example.com, dan, @x.com')).toEqual({
      emails: ['dan@example.com'],
      invalid: ['dan', '@x.com'],
    });
    expect(parseEmailList('  ')).toEqual({ emails: [], invalid: [] });
  });
});

describe('invitesSummary', () => {
  it('says what happened to each address', () => {
    expect(
      invitesSummary({ sent: 2, alreadyInvited: 1, alreadyMembers: 1, failed: 0, invalid: [] }),
    ).toBe('Sent 2 invites. 1 person already had one. 1 person is already in the league.');
    expect(
      invitesSummary({ sent: 1, alreadyInvited: 0, alreadyMembers: 2, failed: 1, invalid: ['x'] }),
    ).toBe(
      'Sent 1 invite. 2 people are already in the league. 1 couldn’t be sent. Try it again later. Couldn’t read: x.',
    );
  });
});
