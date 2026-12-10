import { describe, expect, it } from 'vitest';

import {
  approver,
  inviteCodeInPath,
  inviteLead,
  inviteMeta,
  invitePreviewMeta,
  inviteRules,
  inviteUrl,
  looksLikeInviteCode,
  maskEmail,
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
  pickStyle: 'home_draw_away',
  pointsPerCorrectPick: 1,
  prizeNote: '£10 each, winner takes all',
};

describe('invite text', () => {
  it('describes the pool in one line', () => {
    expect(inviteMeta(invite)).toBe('8 players · Premier League · Home, Draw or Away');
    expect(inviteMeta({ ...invite, playerCount: 1, pickStyle: 'home_away' })).toBe(
      '1 player · Premier League · Home or Away',
    );
  });

  it('says who runs the pool once signed in', () => {
    expect(invitePreviewMeta(invite)).toBe('Run by Dan P · 8 players · Premier League 2026/27');
    expect(invitePreviewMeta({ ...invite, adminName: null, playerCount: 1 })).toBe(
      '1 player · Premier League 2026/27',
    );
  });

  it('names the admin, or stays neutral without one', () => {
    expect(inviteLead(invite)).toBe('Dan P invited you to');
    expect(approver(invite)).toBe('Dan P');
    expect(inviteLead({ ...invite, adminName: null })).toBe("You're invited to");
    expect(approver({ ...invite, adminName: null })).toBe('the pool admin');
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
    expect(inviteCodeInPath('/pools/join/abc')).toBeUndefined();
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

  it('spells out the rules', () => {
    expect(inviteRules(invite)).toEqual([
      'Pick Home, Draw or Away for every match',
      '1 point per correct pick, 0 for a missed pick',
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
