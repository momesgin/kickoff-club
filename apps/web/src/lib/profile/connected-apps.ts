import { groupByDay } from '../activity-days.ts';
import { updatedAgo } from '../table/view.ts';

import type { Day } from '../activity-days.ts';
import type { AppActivityEntry, ConnectedApp } from '@kickoff/db';
import type { IconName } from '@kickoff/ui';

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

/** What each MCP tool reads, after "Claude read", and the icon its line shows. */
const reads: Record<string, { readonly what: string; readonly icon: IconName }> = {
  my_pools: { what: 'your leagues', icon: 'trophy' },
  fixtures: { what: 'the fixtures', icon: 'results' },
  my_picks: { what: 'your picks', icon: 'picks' },
  everyones_picks: { what: 'everyone’s picks', icon: 'results' },
  standings: { what: 'the table', icon: 'table' },
  pool_rules: { what: 'the rules', icon: 'info' },
};

/** A line of Connected apps › Activity: "Claude read your picks in Emad league." */
export const appActivityLine = (
  entry: Pick<AppActivityEntry, 'appName' | 'action' | 'poolName'>,
): { readonly sentence: string; readonly icon: IconName } => {
  if (entry.action === 'connected') return { sentence: `${entry.appName} connected`, icon: 'link' };
  if (entry.action === 'disconnected') {
    return { sentence: `${entry.appName} was disconnected`, icon: 'close' };
  }
  const read = reads[entry.action] ?? { what: 'your Kickoff Club', icon: 'clock' };
  const where = entry.poolName === null ? '' : ` in ${entry.poolName}`;
  return { sentence: `${entry.appName} read ${read.what}${where}`, icon: read.icon };
};

export type AppActivityDay = Day<{
  readonly id: string;
  readonly sentence: string;
  readonly icon: IconName;
  readonly time: string;
  readonly dateTime: string;
}>;

/** Connected apps › Activity, grouped by day in the person's time zone, newest first. */
export const appActivityDays = (
  entries: readonly AppActivityEntry[],
  timeZone: string,
  now: Date,
): AppActivityDay[] =>
  groupByDay(entries, timeZone, now, (entry, when) => ({
    id: entry.id,
    ...appActivityLine(entry),
    ...when,
  }));

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The Activity row's value: "7 this week" or "None this week". */
export const appActivityValue = (entries: readonly Pick<AppActivityEntry, 'at'>[], now: Date) => {
  const count = entries.filter((entry) => entry.at.getTime() > now.getTime() - WEEK_MS).length;
  return count === 0 ? 'None this week' : `${count.toLocaleString('en-GB')} this week`;
};
