// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { activityDays, activitySentence } from './activity.ts';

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
    [
      {
        kind: 'result_corrected',
        match: 'Brentford v Newcastle',
        change: 'score',
        score: '2–1',
        feed: '1–1',
        reason: 'Late goal missing in the feed',
      },
      'Mo corrected Brentford v Newcastle to 2–1. The feed showed 1–1. Reason: Late goal missing in the feed',
    ],
    [
      {
        kind: 'result_corrected',
        match: 'Spurs v Leeds',
        change: 'postponed',
        score: null,
        feed: null,
        reason: 'Called off for fog',
      },
      'Mo marked Spurs v Leeds as postponed. Reason: Called off for fog',
    ],
    [
      {
        kind: 'result_corrected',
        match: 'Spurs v Leeds',
        change: 'void',
        score: null,
        feed: '0–0',
        reason: 'Abandoned',
      },
      'Mo marked Spurs v Leeds as void. The feed showed 0–0. Reason: Abandoned',
    ],
    [
      { kind: 'result_reverted', match: 'Spurs v Leeds' },
      'Mo used the data feed again for Spurs v Leeds.',
    ],
    [{ kind: 'request_answered', name: 'Sara K', approved: true }, 'Mo approved Sara K.'],
    [
      { kind: 'request_answered', name: 'Dan P', approved: false },
      'Mo declined Dan P’s request to join.',
    ],
    [{ kind: 'member_removed', name: 'Dan P' }, 'Mo removed Dan P from the pool.'],
    [{ kind: 'placeholder_deleted', name: 'Kim' }, 'Mo deleted the imported player Kim.'],
    [{ kind: 'co_admin_changed', name: 'Kaveh', coAdmin: true }, 'Mo made Kaveh a co-admin.'],
    [{ kind: 'co_admin_changed', name: 'Kaveh', coAdmin: false }, 'Mo removed Kaveh as co-admin.'],
    [{ kind: 'admin_handed_over', name: 'Kaveh' }, 'Mo made Kaveh the admin.'],
    [
      { kind: 'placeholder_merged', from: 'Kim', into: 'Kim Lee' },
      'Mo merged the imported player Kim into Kim Lee.',
    ],
    [
      { kind: 'placeholder_renamed', from: 'Kim', to: 'Kim L' },
      'Mo renamed the imported player Kim to Kim L.',
    ],
    [{ kind: 'pool_renamed', name: 'Sunday Picks' }, 'Mo renamed the pool to “Sunday Picks”.'],
    [{ kind: 'prize_note_changed', note: '£20 each' }, 'Mo changed the prize note to “£20 each”.'],
    [{ kind: 'prize_note_changed', note: null }, 'Mo removed the prize note.'],
    [{ kind: 'pool_logo_changed', reset: false }, 'Mo changed the pool logo.'],
    [{ kind: 'pool_logo_changed', reset: true }, 'Mo set the pool logo back to the trophy.'],
    [{ kind: 'team_logos_changed' }, 'Mo changed the team logos.'],
    [
      { kind: 'import_saved', picks: 1260, playersAdded: 2, rounds: [3, 1, 2] },
      'Mo imported Matchweeks 1 to 3 (1,260 picks) and added 2 players.',
    ],
    [{ kind: 'import_saved', picks: 1, playersAdded: 0, rounds: [] }, 'Mo imported 1 pick.'],
  ])('reads %j', (details, sentence) => {
    expect(activitySentence(entry(details), 'Matchweek')).toBe(sentence);
  });

  it('says "An admin" when the account is gone', () => {
    expect(activitySentence(entry({ kind: 'team_logos_changed' }, undefined, null), 'Round')).toBe(
      'An admin changed the team logos.',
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
      'Matchweek',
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
            sentence: 'Mo changed the team logos.',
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
      'Matchweek',
      'America/Los_Angeles',
      new Date('2026-12-12T15:00:00Z'),
    );
    expect(day).toMatchObject({ label: 'Yesterday', items: [{ time: '17:30' }] });
  });
});
