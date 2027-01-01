// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { supportedTimeZones, validateWelcome } from './validate.ts';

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
