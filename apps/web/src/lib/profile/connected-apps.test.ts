import { describe, expect, it } from 'vitest';

import { connectedAppLine, connectedAppsValue } from './connected-apps.ts';

const now = new Date('2026-12-14T19:00:00Z');

describe('connectedAppsValue', () => {
  it('names one or two apps, and counts the rest', () => {
    expect(connectedAppsValue([])).toBe('None');
    expect(connectedAppsValue([{ name: 'Claude' }])).toBe('Claude');
    expect(connectedAppsValue([{ name: 'Claude' }, { name: 'Cursor' }])).toBe('Claude, Cursor');
    expect(connectedAppsValue([{ name: 'Claude' }, { name: 'Cursor' }, { name: 'Zed' }])).toBe(
      'Claude +2',
    );
  });
});

describe('connectedAppLine', () => {
  it('says when the app was connected, in the person’s time zone, and last used', () => {
    const app = {
      connectedAt: new Date('2026-12-14T05:00:00Z'),
      lastUsedAt: new Date('2026-12-14T17:00:00Z'),
    };
    expect(connectedAppLine(app, now, 'America/Vancouver')).toBe(
      'Connected 13 Dec · Used 2 hr ago',
    );
    expect(connectedAppLine(app, now, 'Europe/London')).toBe('Connected 14 Dec · Used 2 hr ago');
  });

  it('says when an app was never used', () => {
    expect(connectedAppLine({ connectedAt: now, lastUsedAt: null }, now, 'UTC')).toBe(
      'Connected 14 Dec · Not used yet',
    );
  });
});
