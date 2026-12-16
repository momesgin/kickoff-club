import { describe, expect, it } from 'vitest';

import {
  appActivityDays,
  appActivityLine,
  appActivityValue,
  connectedAppLine,
  connectedAppsValue,
} from './connected-apps.ts';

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

describe('appActivityLine', () => {
  const line = (action: string, poolName: string | null = null) =>
    appActivityLine({ appName: 'Claude', action, poolName });

  it('says what the app read, and in which league', () => {
    expect(line('my_picks', 'Emad league')).toEqual({
      sentence: 'Claude read your picks in Emad league',
      icon: 'picks',
    });
    expect(line('everyones_picks', 'Office league').sentence).toBe(
      'Claude read everyone’s picks in Office league',
    );
    expect(line('standings', 'Emad league').sentence).toBe('Claude read the table in Emad league');
    expect(line('my_pools')).toEqual({ sentence: 'Claude read your leagues', icon: 'trophy' });
  });

  it('says when the app was connected and disconnected', () => {
    expect(line('connected')).toEqual({ sentence: 'Claude connected', icon: 'link' });
    expect(line('disconnected').sentence).toBe('Claude was disconnected');
  });

  it('drops the league when it was deleted, and names a tool it doesn’t know plainly', () => {
    expect(line('pool_rules', null).sentence).toBe('Claude read the rules');
    expect(line('new_tool').sentence).toBe('Claude read your Kickoff Club');
  });
});

describe('appActivityDays', () => {
  it('groups lines by day in the person’s time zone', () => {
    const entry = (id: string, iso: string) => ({
      id,
      appName: 'Claude',
      action: 'my_pools',
      poolName: null,
      at: new Date(iso),
    });
    const days = appActivityDays(
      [entry('a', '2026-12-14T18:00:00Z'), entry('b', '2026-12-14T05:00:00Z')],
      'Asia/Tokyo',
      now,
    );
    expect(days.map((day) => [day.label, day.items.map((item) => item.time)])).toEqual([
      ['Today', ['03:00']],
      ['Yesterday', ['14:00']],
    ]);
  });
});

describe('appActivityValue', () => {
  it('counts the last 7 days', () => {
    const daysAgo = (n: number) => ({ at: new Date(now.getTime() - n * 24 * 60 * 60 * 1000) });
    expect(appActivityValue([], now)).toBe('None this week');
    expect(appActivityValue([daysAgo(0), daysAgo(6), daysAgo(8)], now)).toBe('2 this week');
    expect(appActivityValue([daysAgo(8)], now)).toBe('None this week');
  });
});
