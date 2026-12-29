// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { activityDays, activitySentence, pointChanges } from './activity.ts';

import type { ActivityDetails, ActivityEntry } from '@kickoff/db';

const entry = (
  details: ActivityDetails,
  at = '2026-12-12T14:05:00Z',
  actorName: string | null = 'Mo',
): ActivityEntry => ({
  id: at,
  actorName,
  details,
  at: new Date(at),
});

describe('activitySentence (#44)', () => {
  it.each<[ActivityDetails, string]>([
    [{ kind: 'reminder_sent', players: 3 }, 'Mo sent a reminder to 3 players.'],
    [{ kind: 'reminder_sent', players: 1 }, 'Mo sent a reminder to 1 player.'],
    [{ kind: 'request_answered', name: 'Sara K', approved: true }, 'Mo approved Sara K.'],
    [
      { kind: 'request_answered', name: 'Dan P', approved: false },
      'Mo declined Dan P’s request to join.',
    ],
    [{ kind: 'member_removed', name: 'Dan P' }, 'Mo removed Dan P from the league.'],
    [{ kind: 'placeholder_deleted', name: 'Kim' }, 'Mo deleted Kim, who wasn’t on the app yet.'],
    [{ kind: 'co_admin_changed', name: 'Kaveh', coAdmin: true }, 'Mo made Kaveh a co-admin.'],
    [{ kind: 'co_admin_changed', name: 'Kaveh', coAdmin: false }, 'Mo removed Kaveh as co-admin.'],
    [{ kind: 'admin_handed_over', name: 'Kaveh' }, 'Mo made Kaveh the admin.'],
    [
      { kind: 'placeholder_merged', from: 'Kim', into: 'Kim Lee' },
      'Mo merged Kim, who wasn’t on the app yet, into Kim Lee.',
    ],
    [
      { kind: 'placeholder_renamed', from: 'Kim', to: 'Kim L' },
      'Mo renamed Kim, who isn’t on the app yet, to Kim L.',
    ],
    [{ kind: 'pool_renamed', name: 'Sunday Picks' }, 'Mo renamed the league to “Sunday Picks”.'],
    [{ kind: 'prize_note_changed', note: '£20 each' }, 'Mo changed the prize note to “£20 each”.'],
    [{ kind: 'prize_note_changed', note: null }, 'Mo removed the prize note.'],
    [{ kind: 'pool_logo_changed', reset: false }, 'Mo changed the league image.'],
    [{ kind: 'pool_logo_changed', reset: true }, 'Mo set the league image back to the trophy.'],
    [{ kind: 'team_logos_changed' }, 'Mo changed the team images.'],
    [
      { kind: 'import_saved', players: 12, playersAdded: 2 },
      'Mo imported starting points for 12 players, 2 of them not on the app yet.',
    ],
    [
      { kind: 'import_saved', players: 3, playersAdded: 3 },
      'Mo imported starting points for 3 players, all of them not on the app yet.',
    ],
    [
      { kind: 'import_saved', players: 1, playersAdded: 0 },
      'Mo imported starting points for 1 player.',
    ],
    [
      { kind: 'import_saved', players: 10, playersAdded: 0, total: true },
      'Mo imported new totals for 10 players.',
    ],
    [
      { kind: 'starting_points_set', name: 'Sara K', from: 0, to: 42 },
      'Mo changed Sara K’s starting points from 0 to 42.',
    ],
    [
      { kind: 'starting_points_set', name: 'Sara K', from: 80, to: 95, total: true },
      'Mo changed Sara K’s total from 80 to 95.',
    ],
    [
      { kind: 'placeholder_added', name: 'Reza', points: 31 },
      'Mo added Reza, who isn’t on the app yet, with 31 starting points.',
    ],
    [
      { kind: 'placeholder_added', name: 'Reza', points: 1 },
      'Mo added Reza, who isn’t on the app yet, with 1 starting point.',
    ],
  ])('reads %j', (details, sentence) => {
    expect(activitySentence(entry(details))).toBe(sentence);
  });

  it('says "An admin" when the account is gone', () => {
    expect(activitySentence(entry({ kind: 'team_logos_changed' }, undefined, null))).toBe(
      'An admin changed the team images.',
    );
  });
});

describe('activityDays', () => {
  it('groups by day in the viewer’s time zone, with today and yesterday by name', () => {
    const days = activityDays(
      [
        entry({ kind: 'reminder_sent', players: 3 }, '2026-12-12T11:30:00Z', 'Kaveh'),
        entry({ kind: 'request_answered', name: 'Sara K', approved: true }, '2026-12-11T19:12:00Z'),
        entry({ kind: 'team_logos_changed' }, '2026-12-01T21:03:00Z'),
      ],
      'Europe/London',
      new Date('2026-12-12T15:00:00Z'),
    );
    expect(days).toEqual([
      {
        label: 'Today',
        items: [
          {
            id: '2026-12-12T11:30:00Z',
            sentence: 'Kaveh sent a reminder to 3 players.',
            time: '11:30',
            dateTime: '2026-12-12T11:30:00.000Z',
          },
        ],
      },
      {
        label: 'Yesterday',
        items: [
          {
            id: '2026-12-11T19:12:00Z',
            sentence: 'Mo approved Sara K.',
            time: '19:12',
            dateTime: '2026-12-11T19:12:00.000Z',
          },
        ],
      },
      {
        label: 'Tue 1 Dec',
        items: [
          {
            id: '2026-12-01T21:03:00Z',
            sentence: 'Mo changed the team images.',
            time: '21:03',
            dateTime: '2026-12-01T21:03:00.000Z',
          },
        ],
      },
    ]);
  });

  it('uses the viewer’s own day, not the server’s', () => {
    // 01:30 on the 12th in London is still the evening of the 11th in Los Angeles.
    const [day] = activityDays(
      [entry({ kind: 'team_logos_changed' }, '2026-12-12T01:30:00Z')],
      'America/Los_Angeles',
      new Date('2026-12-12T15:00:00Z'),
    );
    expect(day).toMatchObject({ label: 'Yesterday', items: [{ time: '17:30' }] });
  });
});

describe('pointChanges (#301)', () => {
  it('gives each change to points its sentence and day, in the viewer’s time zone', () => {
    expect(
      pointChanges(
        [
          entry(
            { kind: 'starting_points_set', name: 'Sara K', from: 0, to: 42 },
            '2026-12-13T02:00:00Z',
          ),
        ],
        'America/Edmonton',
      ),
    ).toEqual([
      {
        id: '2026-12-13T02:00:00Z',
        sentence: 'Mo changed Sara K’s starting points from 0 to 42.',
        date: '12 Dec',
        dateTime: '2026-12-13T02:00:00.000Z',
      },
    ]);
  });
});
