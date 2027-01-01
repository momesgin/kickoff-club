import { describe, expect, it } from 'vitest';

import { customReminderAt, reminderDue, reminderTimeLeft } from './reminders.ts';

const deadline = new Date('2026-12-13T12:30:00Z');
const before = (minutes: number) => new Date(deadline.getTime() - minutes * 60_000);

describe('reminderDue', () => {
  it('never sends when reminders are off', () => {
    expect(reminderDue('off', deadline, before(30))).toBe(false);
  });

  it('opens two hours before the deadline and closes at it', () => {
    expect(reminderDue('two_hours', deadline, before(121))).toBe(false);
    expect(reminderDue('two_hours', deadline, before(120))).toBe(true);
    expect(reminderDue('two_hours', deadline, before(1))).toBe(true);
    expect(reminderDue('two_hours', deadline, deadline)).toBe(false);
    expect(reminderDue('two_hours', deadline, before(-5))).toBe(false);
  });

  it('opens a day before the deadline', () => {
    expect(reminderDue('day_before', deadline, before(24 * 60 + 1))).toBe(false);
    expect(reminderDue('day_before', deadline, before(24 * 60))).toBe(true);
    expect(reminderDue('day_before', deadline, before(90))).toBe(true);
  });
});

describe('custom reminder time (#146)', () => {
  // Sunday 13 Dec 2026, 12:30 in London (GMT, so the same as UTC).
  const london = (time: string) => ({ time, timeZone: 'Europe/London' });

  it('picks the last time the clock shows before the deadline', () => {
    expect(customReminderAt(deadline, london('18:00'))?.toISOString()).toBe(
      '2026-12-12T18:00:00.000Z',
    );
    expect(customReminderAt(deadline, london('09:00'))?.toISOString()).toBe(
      '2026-12-13T09:00:00.000Z',
    );
    // Exactly at the deadline is too late, so it is the day before.
    expect(customReminderAt(deadline, london('12:30'))?.toISOString()).toBe(
      '2026-12-12T12:00:00.000Z',
    );
    // An hour after the deadline is the day before too.
    expect(customReminderAt(deadline, london('13:00'))?.toISOString()).toBe(
      '2026-12-12T13:00:00.000Z',
    );
  });

  it('never falls between the last hourly run and the deadline (#728)', () => {
    // Runs a minute past every UTC hour. 12:15 was possible before the list of whole hours.
    const lastRun = new Date('2026-12-13T12:01:00Z');
    expect(reminderDue('custom', deadline, lastRun, london('12:15'))).toBe(true);
    expect(reminderDue('custom', deadline, new Date('2026-12-13T11:01:00Z'), london('12:15'))).toBe(
      false,
    );

    // 17:00 in India is 11:30 UTC. For a 12:00 UTC deadline, only the 11:01 run is in time.
    const noon = new Date('2026-12-13T12:00:00Z');
    const india = { time: '17:00', timeZone: 'Asia/Kolkata' };
    expect(reminderDue('custom', noon, new Date('2026-12-13T11:01:00Z'), india)).toBe(true);
    expect(reminderDue('custom', noon, new Date('2026-12-13T10:01:00Z'), india)).toBe(false);
  });

  it('reads the time in the player’s own zone', () => {
    // 12:30 UTC is 04:30 in Los Angeles, so 18:00 there is Saturday 18:00 PST = Sunday 02:00 UTC.
    expect(
      customReminderAt(deadline, { time: '18:00', timeZone: 'America/Los_Angeles' })?.toISOString(),
    ).toBe('2026-12-13T02:00:00.000Z');
    // 12:30 UTC is 23:30 in Sydney (summer, +11), so 20:00 there is the same evening.
    expect(
      customReminderAt(deadline, { time: '20:00', timeZone: 'Australia/Sydney' })?.toISOString(),
    ).toBe('2026-12-13T09:00:00.000Z');
  });

  it('follows a daylight saving change', () => {
    // Sunday 29 Mar 2026, London moves to BST at 01:00. A 15:00 deadline that day, 18:00 the
    // evening before is still GMT; 09:00 the same morning is BST (08:00 UTC).
    const spring = new Date('2026-03-29T14:00:00Z');
    expect(customReminderAt(spring, london('18:00'))?.toISOString()).toBe(
      '2026-03-28T18:00:00.000Z',
    );
    expect(customReminderAt(spring, london('09:00'))?.toISOString()).toBe(
      '2026-03-29T08:00:00.000Z',
    );
  });

  it('is due from that time until the deadline', () => {
    const custom = london('18:00');
    expect(reminderDue('custom', deadline, new Date('2026-12-12T17:59:00Z'), custom)).toBe(false);
    expect(reminderDue('custom', deadline, new Date('2026-12-12T18:00:00Z'), custom)).toBe(true);
    expect(reminderDue('custom', deadline, before(1), custom)).toBe(true);
    expect(reminderDue('custom', deadline, deadline, custom)).toBe(false);
  });

  it('is never due without a valid time', () => {
    expect(reminderDue('custom', deadline, before(1))).toBe(false);
    expect(reminderDue('custom', deadline, before(1), london('25:00'))).toBe(false);
    expect(customReminderAt(deadline, london('6pm'))).toBeNull();
  });
});

describe('reminderTimeLeft', () => {
  it('rounds to the nearest day, hour or minute', () => {
    expect(reminderTimeLeft(deadline, before(24 * 60))).toBe('1 day');
    expect(reminderTimeLeft(deadline, before(22 * 60))).toBe('1 day');
    expect(reminderTimeLeft(deadline, before(5 * 60 + 10))).toBe('5 hours');
    expect(reminderTimeLeft(deadline, before(119))).toBe('2 hours');
    expect(reminderTimeLeft(deadline, before(65))).toBe('1 hour');
    expect(reminderTimeLeft(deadline, before(40))).toBe('40 minutes');
    expect(reminderTimeLeft(deadline, before(1))).toBe('1 minute');
    expect(reminderTimeLeft(deadline, before(0))).toBe('1 minute');
  });
});
