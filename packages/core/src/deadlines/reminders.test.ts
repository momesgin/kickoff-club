import { describe, expect, it } from 'vitest';

import { reminderDue, reminderTimeLeft } from './reminders.ts';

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
