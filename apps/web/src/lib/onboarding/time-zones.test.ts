// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { timeZoneCity, timeZoneLabel, timeZoneOptions } from './time-zones.ts';

const winter = new Date('2026-01-15T12:00:00Z');
const summer = new Date('2026-07-15T12:00:00Z');

describe('timeZoneLabel', () => {
  it('leads with the city and adds the everyday name and offset', () => {
    expect(timeZoneLabel('America/Vancouver', winter)).toBe('Vancouver · Pacific Time (GMT−8)');
  });

  it('follows daylight saving', () => {
    expect(timeZoneLabel('America/Vancouver', summer)).toBe('Vancouver · Pacific Time (GMT−7)');
  });

  it('handles half-hour offsets and multi-word cities', () => {
    expect(timeZoneLabel('Asia/Kolkata', winter)).toBe('Kolkata · India Standard Time (GMT+5:30)');
    expect(timeZoneLabel('America/Argentina/Buenos_Aires', winter)).toMatch(/^Buenos Aires · /);
  });

  it('names UTC plainly', () => {
    expect(timeZoneLabel('UTC', winter)).toBe('UTC · Coordinated Universal Time');
  });
});

describe('timeZoneOptions', () => {
  it('orders zones west to east and keeps the stored id', () => {
    const options = timeZoneOptions(['Europe/London', 'Asia/Tehran', 'America/Vancouver'], winter);
    expect(options.map((option) => option.value)).toEqual([
      'America/Vancouver',
      'Europe/London',
      'Asia/Tehran',
    ]);
  });

  it('sorts zones with the same offset by label', () => {
    const options = timeZoneOptions(['America/Vancouver', 'America/Los_Angeles'], winter);
    expect(options.map((option) => option.value)).toEqual([
      'America/Los_Angeles',
      'America/Vancouver',
    ]);
  });
});

describe('timeZoneCity', () => {
  it('names the city, with spaces', () => {
    expect(timeZoneCity('America/Vancouver')).toBe('Vancouver');
    expect(timeZoneCity('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(timeZoneCity('UTC')).toBe('UTC');
  });
});
