// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseEmailChanges, poolLine, rulesSentence, signInMethod } from './preferences.ts';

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

describe('rulesSentence', () => {
  it('explains home or away scoring', () => {
    expect(
      rulesSentence({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 }),
    ).toBe('1 point per correct pick. A draw counts for the away team.');
  });

  it('explains draws and points for missed picks', () => {
    expect(
      rulesSentence({ pickStyle: 'home_draw_away', pointsPerCorrectPick: 3, missedPickPoints: 1 }),
    ).toBe('3 points per correct pick. Pick home, draw or away. A missed pick still gets 1 point.');
  });
});

describe('poolLine and signInMethod', () => {
  it('describes the pool', () => {
    expect(
      poolLine({ competitionName: 'Premier League', seasonName: '2026/27', playerCount: 1 }),
    ).toBe('Premier League 2026/27 · 1 player');
  });

  it('names Google when it is linked, else the email code', () => {
    expect(signInMethod(['google'])).toBe('Signed in with Google');
    expect(signInMethod([])).toBe('Signed in with an email code');
  });
});
