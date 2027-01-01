// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { supportedTimeZones, validateWelcome, welcomeEmails } from './validate.ts';

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

const errorsOf = (data: FormData) => {
  const result = validateWelcome(data);
  return result.ok ? {} : result.errors;
};

describe('validateWelcome', () => {
  it('accepts a name and a real time zone, tidying the spaces in the name', () => {
    expect(validateWelcome(form({ name: '  Amir   Sadagh ', timeZone: 'Europe/London' }))).toEqual({
      ok: true,
      value: { name: 'Amir Sadagh', timeZone: 'Europe/London' },
    });
  });

  it('accepts names in any script', () => {
    expect(validateWelcome(form({ name: 'کاوه', timeZone: 'Asia/Tehran' })).ok).toBe(true);
  });

  it('rejects an empty or too-long name', () => {
    expect(errorsOf(form({ name: '   ', timeZone: 'UTC' })).name).toMatch(/Enter/);
    expect(errorsOf(form({ name: 'x'.repeat(31), timeZone: 'UTC' })).name).toMatch(/30 characters/);
  });

  it('rejects a time zone that is not in the list', () => {
    expect(errorsOf(form({ name: 'Mo', timeZone: 'Mars/Olympus' })).timeZone).toBeDefined();
  });

  it('knows a zone by its old and its new name (#715)', () => {
    const zoneOf = (timeZone: string) => {
      const result = validateWelcome(form({ name: 'Mo', timeZone }));
      return result.ok ? result.value.timeZone : undefined;
    };
    expect(zoneOf('Europe/Kyiv')).toBeDefined();
    expect(zoneOf('Europe/Kyiv')).toBe(zoneOf('Europe/Kiev'));
    expect(supportedTimeZones()).toContain(zoneOf('Asia/Kolkata'));
  });

  it('treats missing fields as empty', () => {
    expect(validateWelcome(new FormData())).toMatchObject({ ok: false });
  });
});

describe('supportedTimeZones', () => {
  it('lists real zones in order, UTC included', () => {
    const zones = supportedTimeZones();
    expect(zones).toContain('Europe/London');
    expect(zones).toContain('UTC');
    expect([...zones].sort()).toEqual(zones);
  });
});

describe('welcomeEmails (#715)', () => {
  it('reads the choices, and the time field wins over the time in them', () => {
    const emails = JSON.stringify({
      receiptEmails: false,
      reminder: 'custom',
      reminderTime: '18:00',
      revealAlerts: true,
    });
    expect(welcomeEmails(form({ emails, reminderTime: '09:30' }))).toEqual({
      receiptEmails: false,
      reminder: 'custom',
      reminderTime: '09:30',
      revealAlerts: true,
    });
  });

  it('leaves the defaults alone when nothing valid was sent', () => {
    expect(welcomeEmails(new FormData())).toEqual({});
    expect(welcomeEmails(form({ emails: '{not json', reminderTime: '25:00' }))).toEqual({});
  });
});
