import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConnectedApps } from './ConnectedApps.tsx';

import type { AppActivityCounts, ConnectedApp } from '@kickoff/db';

vi.mock('../actions.ts', () => ({ disconnectMyApp: vi.fn() }));

afterEach(cleanup);

const now = new Date('2026-12-14T19:00:00Z');
const claude: ConnectedApp = {
  clientId: 'client-1',
  name: 'Claude',
  connectedAt: new Date('2026-12-14T12:00:00Z'),
  lastUsedAt: new Date('2026-12-14T17:00:00Z'),
};
const quiet: AppActivityCounts = { total: 0, lastWeek: 0 };

const renderApps = (apps: readonly ConnectedApp[], activity: AppActivityCounts) =>
  render(
    <ConnectedApps
      apps={apps}
      activity={activity}
      address="https://example.com/api/mcp"
      timeZone="Europe/London"
      now={now}
    />,
  );

const activityLink = () => screen.queryByRole('link', { name: /^Activity/u });

describe('ConnectedApps', () => {
  it('shows only how to connect an app before there is one', () => {
    renderApps([], quiet);

    expect(screen.getByRole('heading', { name: 'Connect an AI app' })).toBeTruthy();
    expect(screen.getByText('https://example.com/api/mcp')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy address' })).toBeTruthy();
    expect(activityLink()).toBeNull();
    expect(screen.queryByText(/To use an app again/u)).toBeNull();
  });

  it('lists each app with Disconnect, and links to the activity', () => {
    renderApps([claude, { ...claude, clientId: 'client-2', name: 'Cursor' }], {
      total: 9,
      lastWeek: 7,
    });

    expect(screen.getAllByText('Connected 14 Dec · Used 2 hr ago')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Disconnect Claude' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect Cursor' })).toBeTruthy();
    expect(activityLink()?.getAttribute('href')).toBe('/profile/apps/activity');
    expect(activityLink()?.textContent).toContain('7 this week');
  });

  it('keeps the activity link after the last app is disconnected', () => {
    renderApps([], { total: 2, lastWeek: 2 });

    expect(activityLink()).toBeTruthy();
    expect(screen.queryByText(/To use an app again/u)).toBeNull();
  });
});
