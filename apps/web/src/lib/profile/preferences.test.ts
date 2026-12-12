// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseEmailChanges, signInMethod } from './preferences.ts';

describe('parseEmailChanges', () => {
  it('keeps known settings with valid values', () => {
    expect(
      parseEmailChanges({ receiptEmails: false, reminder: 'day_before', weeklyRecap: true }),
    ).toEqual({ receiptEmails: false, reminder: 'day_before', weeklyRecap: true });
  });

  it('keeps a custom reminder and its time of day (#146)', () => {
    expect(parseEmailChanges({ reminder: 'custom', reminderTime: '18:00' })).toEqual({
      reminder: 'custom',
      reminderTime: '18:00',
    });
    expect(parseEmailChanges({ reminderTime: '24:00' })).toEqual({});
    expect(parseEmailChanges({ reminderTime: '6pm' })).toEqual({});
    expect(parseEmailChanges({ reminderTime: 1800 })).toEqual({});
  });

  it('drops anything else', () => {
    expect(
      parseEmailChanges({ receiptEmails: 'no', reminder: 'hourly', name: 'Mallory', admin: true }),
    ).toEqual({});
    expect(parseEmailChanges(null)).toEqual({});
    expect(parseEmailChanges('receiptEmails')).toEqual({});
  });
});

describe('signInMethod', () => {
  it('names Google when it is linked, else the email code', () => {
    expect(signInMethod(['google'])).toBe('Signed in with Google');
    expect(signInMethod([])).toBe('Signed in with an email code');
  });
});
