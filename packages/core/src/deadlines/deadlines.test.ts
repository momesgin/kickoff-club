import { describe, expect, it } from 'vitest';

import {
  deadlineLabel,
  formatKickoff,
  formatTimeLeft,
  roundDeadline,
  roundWindow,
  type ScheduledMatch,
} from './deadlines.ts';

import type { MatchStatus } from '../scoring/types.ts';

const at = (iso: string) => new Date(iso);
const match = (iso: string, status: MatchStatus = 'scheduled'): ScheduledMatch => ({
  kickoffAt: at(iso),
  status,
});

// A Saturday 12:30 London kickoff in December, then the rest of the weekend.
const matchweek = [
  match('2026-12-13T15:00:00Z'),
  match('2026-12-12T12:30:00Z'),
  match('2026-12-14T16:30:00Z'),
];

describe('roundDeadline', () => {
  it('is the first kickoff, whatever order the matches come in', () => {
    expect(roundDeadline(matchweek)).toEqual(at('2026-12-12T12:30:00Z'));
  });

  it('is null for a round with no matches yet', () => {
    expect(roundDeadline([])).toBeNull();
  });

  it('skips a postponed first match and locks at the next kickoff', () => {
    const [sunday, saturday, monday] = matchweek;
    const postponed = { ...saturday, status: 'postponed' } as const;
    expect(roundDeadline([sunday, postponed, monday] as ScheduledMatch[])).toEqual(
      at('2026-12-13T15:00:00Z'),
    );
  });

  it('skips a cancelled match', () => {
    expect(
      roundDeadline([match('2026-12-12T12:30:00Z', 'cancelled'), match('2026-12-12T15:00:00Z')]),
    ).toEqual(at('2026-12-12T15:00:00Z'));
  });

  it('brings the deadline forward when a match is rescheduled earlier', () => {
    const rescheduled = match('2026-12-11T20:00:00Z');
    expect(roundDeadline([...matchweek, rescheduled])).toEqual(at('2026-12-11T20:00:00Z'));
  });

  it('keeps counting matches that are live or finished', () => {
    expect(
      roundDeadline([match('2026-12-12T12:30:00Z', 'finished'), match('2026-12-12T15:00:00Z')]),
    ).toEqual(at('2026-12-12T12:30:00Z'));
    expect(roundDeadline([match('2026-12-12T12:30:00Z', 'live')])).toEqual(
      at('2026-12-12T12:30:00Z'),
    );
  });

  it('is null when every match is postponed or cancelled', () => {
    expect(
      roundDeadline([
        match('2026-12-12T12:30:00Z', 'postponed'),
        match('2026-12-12T15:00:00Z', 'cancelled'),
      ]),
    ).toBeNull();
  });

  it('refuses an invalid kickoff instead of ignoring it', () => {
    expect(() => roundDeadline([match('not a date')])).toThrow(RangeError);
  });
});

describe('roundWindow', () => {
  it('is open until the first kickoff', () => {
    expect(roundWindow(matchweek, at('2026-12-12T12:29:59.999Z'))).toEqual({
      state: 'open',
      deadline: at('2026-12-12T12:30:00Z'),
    });
  });

  it('locks at the exact moment of the first kickoff', () => {
    expect(roundWindow(matchweek, at('2026-12-12T12:30:00Z')).state).toBe('locked');
  });

  it('is empty when there is nothing to pick', () => {
    expect(roundWindow([], at('2026-12-12T12:00:00Z'))).toEqual({ state: 'empty' });
  });

  it('stays locked once locked, even if the first match is postponed afterwards', () => {
    const abandoned = [match('2026-12-12T12:30:00Z', 'postponed'), match('2026-12-13T15:00:00Z')];
    const now = at('2026-12-12T13:00:00Z');
    // Without the record, the deadline would move to Sunday and reopen revealed picks.
    expect(roundWindow(abandoned, now).state).toBe('open');
    expect(roundWindow(abandoned, now, at('2026-12-12T12:30:00Z'))).toEqual({
      state: 'locked',
      deadline: at('2026-12-12T12:30:00Z'),
    });
  });
});

describe('formatTimeLeft', () => {
  const deadline = at('2026-12-12T12:30:00Z');
  it.each([
    ['2026-12-10T20:30:00Z', '1d 16h'],
    ['2026-12-05T12:30:00Z', '7d 0h'],
    ['2026-12-12T10:25:00Z', '2h 5m'],
    ['2026-12-12T11:30:00Z', '1h 0m'],
    ['2026-12-12T12:18:00Z', '12m'],
    ['2026-12-12T12:28:59Z', '1m'],
    ['2026-12-12T12:29:30Z', 'under a minute'],
    ['2026-12-12T12:31:00Z', 'under a minute'],
  ])('from %s reads %s', (now, label) => {
    expect(formatTimeLeft(deadline, at(now))).toBe(label);
  });

  it('rounds down, never promising more time than is left', () => {
    expect(formatTimeLeft(deadline, at('2026-12-12T10:30:00.001Z'))).toBe('1h 59m');
  });

  it('counts real hours across a daylight saving change', () => {
    // Los Angeles falls back at 02:00 on 1 Nov 2026: wall clocks show 25 hours between these.
    expect(formatTimeLeft(at('2026-11-01T15:00:00Z'), at('2026-10-31T15:00:00Z'))).toBe('1d 0h');
  });
});

// The tests use Los Angeles for Pacific time, not Vancouver: British Columbia stays on daylight
// time all year from November 2026, and older time zone data on a machine doesn't know that yet.
describe('formatKickoff', () => {
  it('shows a time in the player’s own time zone', () => {
    const kickoff = at('2026-12-12T12:30:00Z');
    expect(formatKickoff(kickoff, 'Europe/London')).toBe('Sat 12 Dec, 12:30');
    expect(formatKickoff(kickoff, 'America/Los_Angeles')).toBe('Sat 12 Dec, 04:30');
    expect(formatKickoff(kickoff, 'UTC')).toBe('Sat 12 Dec, 12:30');
  });

  it('uses the local date around midnight, not the UTC one', () => {
    // 07:30 UTC Sunday is still Saturday evening in Los Angeles.
    expect(formatKickoff(at('2026-12-13T07:30:00Z'), 'America/Los_Angeles')).toBe(
      'Sat 12 Dec, 23:30',
    );
    // And a late Saturday kickoff in Los Angeles is already Sunday in Tokyo.
    expect(formatKickoff(at('2026-12-13T07:30:00Z'), 'Asia/Tokyo')).toBe('Sun 13 Dec, 16:30');
  });

  it('writes midnight as 00:00', () => {
    expect(formatKickoff(at('2026-12-13T00:00:00Z'), 'UTC')).toBe('Sun 13 Dec, 00:00');
  });

  it('follows each zone’s own daylight saving dates', () => {
    // The UK fell back on 25 Oct, Los Angeles on 1 Nov: the same 15:00 London kickoff is
    // 08:00 one week and 07:00 the next in Los Angeles.
    expect(formatKickoff(at('2026-10-31T15:00:00Z'), 'Europe/London')).toBe('Sat 31 Oct, 15:00');
    expect(formatKickoff(at('2026-10-31T15:00:00Z'), 'America/Los_Angeles')).toBe(
      'Sat 31 Oct, 08:00',
    );
    expect(formatKickoff(at('2026-11-07T15:00:00Z'), 'America/Los_Angeles')).toBe(
      'Sat 7 Nov, 07:00',
    );
  });

  it('handles a half-hour zone', () => {
    expect(formatKickoff(at('2026-12-12T12:30:00Z'), 'Asia/Kolkata')).toBe('Sat 12 Dec, 18:00');
  });

  it('refuses an unknown time zone', () => {
    expect(() => formatKickoff(at('2026-12-12T12:30:00Z'), 'Mars/Olympus_Mons')).toThrow(
      RangeError,
    );
  });
});

describe('deadlineLabel', () => {
  const deadline = at('2026-12-12T12:30:00Z');

  it('counts down while open', () => {
    expect(
      deadlineLabel({ state: 'open', deadline }, at('2026-12-10T20:30:00Z'), 'America/Los_Angeles'),
    ).toBe('Locks in 1d 16h');
  });

  it('shows the lock time in the player’s zone once locked', () => {
    const locked = { state: 'locked', deadline } as const;
    const now = at('2026-12-12T13:00:00Z');
    expect(deadlineLabel(locked, now, 'Europe/London')).toBe('Locked at 12:30 Sat');
    expect(deadlineLabel(locked, now, 'America/Los_Angeles')).toBe('Locked at 04:30 Sat');
  });

  it('has nothing to say for an empty round', () => {
    expect(deadlineLabel({ state: 'empty' }, at('2026-12-12T13:00:00Z'), 'UTC')).toBeNull();
  });
});
