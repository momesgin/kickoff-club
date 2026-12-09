import { describe, expect, it } from 'vitest';

import { approver, inviteLead, inviteMeta, looksLikeInviteCode } from './invite.ts';

import type { PoolInvite } from '@kickoff/db';

const invite: PoolInvite = {
  poolName: 'Office League',
  adminName: 'Dan P',
  playerCount: 8,
  competitionName: 'Premier League',
  pickStyle: 'home_draw_away',
};

describe('invite text', () => {
  it('describes the pool in one line', () => {
    expect(inviteMeta(invite)).toBe('8 players · Premier League · Home, Draw or Away');
    expect(inviteMeta({ ...invite, playerCount: 1, pickStyle: 'home_away' })).toBe(
      '1 player · Premier League · Home or Away',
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
