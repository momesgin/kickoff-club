import { describe, expect, it } from 'vitest';

import { poolDeletedEmails, poolNameMatches } from './delete.ts';

import type { DeletePoolResult } from '@kickoff/db';

describe('poolNameMatches', () => {
  it('ignores case and spaces at the ends', () => {
    expect(poolNameMatches('  office league ', 'Office League')).toBe(true);
  });

  it('needs the whole name', () => {
    expect(poolNameMatches('Office', 'Office League')).toBe(false);
    expect(poolNameMatches('', 'Office League')).toBe(false);
  });
});

describe('poolDeletedEmails', () => {
  const standing = (rank: number, shared = false) => ({
    rank,
    shared,
    points: 10 - rank,
    correct: 10 - rank,
    exact: 0,
    picks: 20,
    rounds: 2,
  });
  const result: Extract<DeletePoolResult, { deleted: true }> = {
    deleted: true,
    poolName: 'Office League',
    competitionName: 'Premier League',
    seasonName: '2026/27',
    roundLabel: 'Matchweek',
    tableSize: 3,
    leaders: { names: ['Sara'], points: 9 },
    players: [
      { userId: 'u-mo', name: 'Mo', email: 'mo@example.com', standing: standing(2) },
      { userId: 'u-sara', name: 'Sara', email: 'sara@example.com', standing: standing(1) },
      { userId: 'u-new', name: 'New', email: 'new@example.com', standing: null },
    ],
  };

  it('writes one email per player, in their own words', () => {
    const emails = poolDeletedEmails(result, { id: 'u-mo', name: 'Mo' }, 'https://k.test/leagues');

    expect(emails.map((email) => [email.to, email.deletedBy])).toEqual([
      ['mo@example.com', null],
      ['sara@example.com', 'Mo'],
      ['new@example.com', 'Mo'],
    ]);
    expect(emails[0]).toMatchObject({
      roundWord: 'matchweek',
      standing: {
        place: '2nd',
        tableSize: 3,
        points: 8,
        correct: 8,
        exact: 0,
        picks: 20,
        rounds: 2,
      },
      leaders: { names: ['Sara'], points: 9 },
      poolsUrl: 'https://k.test/leagues',
    });
  });

  it('leaves out the first-place line for whoever is first, and with no table', () => {
    const emails = poolDeletedEmails(result, { id: 'u-mo', name: 'Mo' }, 'https://k.test/leagues');

    expect(emails[1]?.leaders).toBeNull();
    expect(emails[2]).toMatchObject({ standing: null, leaders: null });
  });
});
