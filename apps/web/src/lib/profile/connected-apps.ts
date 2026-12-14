import { updatedAgo } from '../table/view.ts';

import type { ConnectedApp } from '@kickoff/db';

/** The profile row's value: "None", "Claude", "Claude, Cursor" or "Claude +2". */
export const connectedAppsValue = (apps: readonly Pick<ConnectedApp, 'name'>[]): string => {
  const [first, second] = apps;
  if (!first) return 'None';
  if (apps.length === 1) return first.name;
  if (apps.length === 2 && second) return `${first.name}, ${second.name}`;
  return `${first.name} +${String(apps.length - 1)}`;
};

/** "Connected 14 Dec · Used 2 hr ago", in the person's time zone. */
export const connectedAppLine = (
  app: Pick<ConnectedApp, 'connectedAt' | 'lastUsedAt'>,
  now: Date,
  timeZone: string,
): string => {
  const day = new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short' });
  const connected = app.connectedAt ? `Connected ${day.format(app.connectedAt)}` : 'Connected';
  const used = app.lastUsedAt ? `Used ${updatedAgo(app.lastUsedAt, now)}` : 'Not used yet';
  return `${connected} · ${used}`;
};
