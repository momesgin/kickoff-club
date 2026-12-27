import { describe, expect, it } from 'vitest';

import { groupNudgeUrl, matchweekView, turnoutView } from './matchweek.ts';

import type { ProgressInput } from './matchweek.ts';

const base = { reminder: 'two_hours', remindedAt: null } as const;
const kaveh: ProgressInput = {
  ...base,
  membershipId: 'm-ka',
  userId: 'u-ka',
  name: 'Kaveh',
  picked: 10,
};
const players: ProgressInput[] = [
  { ...base, membershipId: 'm-mo', userId: 'u-mo', name: 'Mo', picked: 0 },
  { ...base, membershipId: 'm-al', userId: null, name: 'Ali F', reminder: null, picked: 0 },
  kaveh,
  { ...base, membershipId: 'm-mi', userId: 'u-mi', name: 'Michael', picked: 3 },
  { ...base, membershipId: 'm-le', userId: 'u-le', name: 'Lee', picked: 0, reminder: 'off' },
  {
    ...base,
    membershipId: 'm-sa',
    userId: 'u-sa',
    name: 'Sara',
    picked: 0,
    remindedAt: new Date('2026-12-10T12:00:00Z'),
  },
];

describe('matchweekView', () => {
  it('lists who still has picks to make and what the viewer can do for each', () => {
    const view = matchweekView(players, 10, 'u-mo');

    expect(view.inLine).toBe('1 of 5 players are in');
    expect(view.stillToPick.map(({ name, detail, state }) => ({ name, detail, state }))).toEqual([
      { name: 'Mo', detail: 'You · no picks yet', state: 'you' },
      { name: 'Michael', detail: '3 of 10 picked', state: 'remind' },
      { name: 'Lee', detail: 'Reminders off · no picks yet', state: 'off' },
      { name: 'Sara', detail: 'Emailed · no picks yet', state: 'sent' },
    ]);
    expect(view.remindable).toEqual(['m-mi']);
  });

  it('says when everyone is in', () => {
    const view = matchweekView([kaveh], 10, 'u-mo');
    expect(view.inLine).toBe('1 of 1 player is in');
    expect(view.stillToPick).toEqual([]);
  });
});

describe('turnoutView', () => {
  const turnout = {
    total: 10,
    players: 9,
    complete: 6,
    stillToPick: [
      { membershipId: 'm-le', name: 'Lee', picked: 0 },
      { membershipId: 'm-mi', name: 'Michael', picked: 3 },
      { membershipId: 'm-mo', name: 'Mo', picked: 0 },
    ],
  };

  it('counts who is in and says how far the others are', () => {
    expect(turnoutView(turnout, 'm-mo')).toEqual({
      inLine: '6 of 9 are in',
      stillToPick: [
        { membershipId: 'm-le', name: 'Lee', detail: 'No picks yet' },
        { membershipId: 'm-mi', name: 'Michael', detail: '3 of 10 picked' },
        { membershipId: 'm-mo', name: 'Mo', detail: 'You · no picks yet' },
      ],
    });
  });

  it('gives a big league only the count', () => {
    expect(
      turnoutView({ total: 10, players: 1480, complete: 1, stillToPick: null }, 'm-mo'),
    ).toEqual({ inLine: '1 of 1480 is in', stillToPick: [] });
  });
});

describe('groupNudgeUrl', () => {
  it('writes a WhatsApp message with the deadline and who is missing', () => {
    const url = groupNudgeUrl({
      roundTitle: 'Matchweek 15',
      deadline: 'Sat 13 Dec, 12:30',
      names: ['Michael', 'Lee'],
      picksUrl: 'https://kickoff.test/leagues/p1/picks',
    });
    expect(decodeURIComponent(url.replace('https://wa.me/?text=', ''))).toBe(
      'Matchweek 15 picks lock Sat 13 Dec, 12:30. Still to pick: Michael, Lee. https://kickoff.test/leagues/p1/picks',
    );
  });
});
