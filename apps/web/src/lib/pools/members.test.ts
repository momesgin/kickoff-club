import { describe, expect, it } from 'vitest';

import { membersView, parseStartingPoints } from './members.ts';

import type { MemberInput } from './members.ts';

const base = {
  role: 'player',
  status: 'active',
  joinedAt: new Date('2026-12-01T10:00:00Z'),
  leftAt: null,
  totalPoints: 83,
  startingPoints: 0,
} as const;

const members: MemberInput[] = [
  { ...base, membershipId: 'm-mo', userId: 'u-mo', name: 'Mo', role: 'admin', totalPoints: 87 },
  { ...base, membershipId: 'm-ka', userId: 'u-ka', name: 'Kaveh', role: 'co_admin' },
  {
    ...base,
    membershipId: 'm-mi',
    userId: 'u-mi',
    name: 'Michael',
    totalPoints: 1,
  },
  {
    ...base,
    membershipId: 'm-al',
    userId: null,
    name: 'Ali F',
    joinedAt: null,
    totalPoints: 40,
  },
  {
    ...base,
    membershipId: 'm-le',
    userId: 'u-le',
    name: 'Lee',
    status: 'left',
    leftAt: new Date('2026-11-03T10:00:00Z'),
  },
];

describe('membersView', () => {
  it('describes each row for the admin and offers what they may do', () => {
    const rows = membersView(members, { userId: 'u-mo', role: 'admin' });
    expect(rows.map(({ name, meta, kind, actions }) => ({ name, meta, kind, actions }))).toEqual([
      { name: 'Mo', meta: 'Admin · 87 pts', kind: 'player', actions: [] },
      {
        name: 'Kaveh',
        meta: '83 pts',
        kind: 'co-admin',
        actions: ['remove-co-admin', 'make-admin', 'remove'],
      },
      {
        name: 'Michael',
        meta: '1 pt',
        kind: 'player',
        actions: ['make-co-admin', 'make-admin', 'remove'],
      },
      {
        name: 'Ali F',
        meta: 'Not joined yet · 40 pts',
        kind: 'placeholder',
        actions: ['merge', 'rename', 'delete'],
      },
      {
        name: 'Lee',
        meta: 'Left on 3 Nov · 83 pts kept',
        kind: 'left',
        actions: [],
      },
    ]);
    expect(rows[2]?.summary).toBe('Player · 1 pt · joined 1 Dec');
  });

  it('lets a co-admin remove players only, and leaves placeholders to the admin', () => {
    const rows = membersView(members, { userId: 'u-ka', role: 'co_admin' });
    expect(rows.map((row) => [row.name, row.actions])).toEqual([
      ['Mo', []],
      ['Kaveh', []],
      ['Michael', ['remove']],
      ['Ali F', []],
      ['Lee', []],
    ]);
    expect(rows[0]?.meta).toBe('Admin · 87 pts');
    expect(rows[1]?.meta).toBe('83 pts');
  });

  it('lets the admin and co-admins set starting points for everyone still in, until they lock', () => {
    const withStart = members.map((member) =>
      member.membershipId === 'm-al' ? { ...member, startingPoints: 40 } : member,
    );
    for (const viewer of [
      { userId: 'u-mo', role: 'admin' },
      { userId: 'u-ka', role: 'co_admin' },
    ] as const) {
      const rows = membersView(withStart, viewer, { startingPointsOpen: true });
      expect(rows.map((row) => [row.name, row.actions.includes('starting-points')])).toEqual([
        ['Mo', true],
        ['Kaveh', true],
        ['Michael', true],
        ['Ali F', true],
        ['Lee', false],
      ]);
      expect(rows[3]?.summary).toBe('Not joined yet · 40 pts · started on 40 pts');
    }
    expect(
      membersView(withStart, { userId: 'u-mo', role: 'admin' }).flatMap((row) => row.actions),
    ).not.toContain('starting-points');
  });

  it('lets the admin and co-admins change totals for everyone still in, when the league allows it (#666)', () => {
    const rows = membersView(
      members.map((member) => ({ ...member, startingPoints: 1 })),
      { userId: 'u-ka', role: 'co_admin' },
      { totalPointsOpen: true },
    );
    expect(rows.map((row) => [row.name, row.actions.includes('total-points')])).toEqual([
      ['Mo', true],
      ['Kaveh', true],
      ['Michael', true],
      ['Ali F', true],
      ['Lee', false],
    ]);
    expect(rows[3]).toMatchObject({ totalPoints: 40, countedPoints: 39 });
    expect(rows.flatMap((row) => row.actions)).not.toContain('starting-points');
  });

  it('offers nothing once the season is over and the league is read-only (#412)', () => {
    const rows = membersView(
      members,
      { userId: 'u-mo', role: 'admin' },
      { readOnly: true, startingPointsOpen: true, totalPointsOpen: true },
    );
    expect(rows.flatMap((row) => row.actions)).toEqual([]);
    expect(rows[1]?.meta).toBe('83 pts');
  });
});

describe('parseStartingPoints', () => {
  it.each([
    ['0', 0],
    [' 42 ', 42],
    ['9999', 9999],
  ])('reads %j', (raw, value) => {
    expect(parseStartingPoints(raw)).toEqual({ ok: true, value });
  });

  it.each(['', '-3', '2.5', 'ten', '10000'])('refuses %j', (raw) => {
    expect(parseStartingPoints(raw).ok).toBe(false);
  });

  it('refuses a missing field', () => {
    expect(parseStartingPoints(null).ok).toBe(false);
  });
});
