import { and, count, desc, eq, gt, gte, lt, sql } from 'drizzle-orm';

import { appActivity } from '../schema/app-activity.ts';
import { oauthClients, oauthConsents } from '../schema/oauth.ts';
import { pools } from '../schema/pools.ts';

import type { Database } from '../database.ts';

/** How long a connected app's activity is kept (#48). */
export const APP_ACTIVITY_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

const oldest = (now: Date) => new Date(now.getTime() - APP_ACTIVITY_DAYS * DAY_MS);

const appName = (name: string | null) => {
  const trimmed = name?.trim() ?? '';
  return trimmed === '' ? 'An app' : trimmed;
};

export interface AppActivityEntry {
  readonly id: string;
  /** The name the app registered with, or "An app". */
  readonly appName: string;
  /** `connected`, `disconnected` or the tool the app called, e.g. `my_picks`. */
  readonly action: string;
  /** The pool the tool read, if any. Null if it read none or the pool was deleted. */
  readonly poolName: string | null;
  readonly at: Date;
}

/**
 * Notes that an app read something for a person (#48), and deletes the person's activity older
 * than 90 days while it's here.
 */
export const recordAppActivity = async (
  db: Database,
  input: {
    readonly userId: string;
    readonly clientId: string;
    readonly action: string;
    readonly poolId?: string;
    readonly now: Date;
  },
): Promise<void> => {
  await db.insert(appActivity).values({
    userId: input.userId,
    clientId: input.clientId,
    action: input.action,
    poolId: input.poolId ?? null,
    at: input.now,
  });
  await db
    .delete(appActivity)
    .where(and(eq(appActivity.userId, input.userId), lt(appActivity.at, oldest(input.now))));
};

/**
 * What a person's connected apps did in the last 90 days, newest first. An app still connected
 * gets its "connected" line from its consent; a disconnect records both lines.
 */
export const listAppActivity = async (
  db: Database,
  userId: string,
  now: Date,
): Promise<AppActivityEntry[]> => {
  const since = oldest(now);
  const [recorded, connected] = await Promise.all([
    db
      .select({
        id: appActivity.id,
        name: oauthClients.name,
        action: appActivity.action,
        poolName: pools.name,
        at: appActivity.at,
      })
      .from(appActivity)
      .innerJoin(oauthClients, eq(oauthClients.clientId, appActivity.clientId))
      .leftJoin(pools, eq(pools.id, appActivity.poolId))
      .where(and(eq(appActivity.userId, userId), gte(appActivity.at, since)))
      .orderBy(desc(appActivity.at)),
    db
      .select({ id: oauthConsents.id, name: oauthClients.name, at: oauthConsents.createdAt })
      .from(oauthConsents)
      .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
      .where(and(eq(oauthConsents.userId, userId), gte(oauthConsents.createdAt, since))),
  ]);
  const entries: AppActivityEntry[] = recorded.map(({ name, ...row }) => ({
    ...row,
    appName: appName(name),
  }));
  for (const { id, name, at } of connected) {
    if (at) entries.push({ id, appName: appName(name), action: 'connected', poolName: null, at });
  }
  return entries.sort((a, b) => b.at.getTime() - a.at.getTime());
};

export interface AppActivityCounts {
  /** Lines `listAppActivity` would return: the last 90 days. */
  readonly total: number;
  /** The ones from the last 7 days. */
  readonly lastWeek: number;
}

/** Counts a person's activity without reading it, for the Activity row on Profile. */
export const countAppActivity = async (
  db: Database,
  userId: string,
  now: Date,
): Promise<AppActivityCounts> => {
  const since = oldest(now);
  const weekAgo = new Date(now.getTime() - WEEK_MS);
  const counts = (at: typeof appActivity.at | typeof oauthConsents.createdAt) => ({
    total: count(),
    lastWeek: sql`count(*) filter (where ${gt(at, weekAgo)})`.mapWith(Number),
  });
  const [[recorded], [connected]] = await Promise.all([
    db
      .select(counts(appActivity.at))
      .from(appActivity)
      .where(and(eq(appActivity.userId, userId), gte(appActivity.at, since))),
    db
      .select(counts(oauthConsents.createdAt))
      .from(oauthConsents)
      .where(and(eq(oauthConsents.userId, userId), gte(oauthConsents.createdAt, since))),
  ]);
  return {
    total: (recorded?.total ?? 0) + (connected?.total ?? 0),
    lastWeek: (recorded?.lastWeek ?? 0) + (connected?.lastWeek ?? 0),
  };
};
