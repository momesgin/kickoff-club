import { consumeRequestLimit, hasMatchOn, hasRoundToLock } from '@kickoff/db';
import { COMPETITIONS, SETTLE_HOURS, STUCK_HOURS, syncLiveScores } from '@kickoff/fixtures';

import type { Database } from '@kickoff/db';
import type { FixturesProvider } from '@kickoff/fixtures';

/**
 * At most one score update a minute for the whole app, however many people have it open. The
 * provider's free plan allows 10 requests a minute, and the scheduled workflow uses one every 5.
 */
export const LIVE_LIMIT = { limit: 1, windowMs: 60_000 } as const;

export const LIVE_LIMIT_KEY = 'live-scores';

export interface LiveRefreshDeps {
  readonly db: Database;
  /** Undefined when no provider key is set: the scheduled workflow is then the only updater. */
  readonly provider: FixturesProvider | undefined;
  readonly now: Date;
  /** Runs after the score update: locks rounds, opens picks and updates the tables. No emails. */
  readonly afterScores: () => Promise<void>;
}

export type LiveRefreshOutcome = 'off' | 'no-match' | 'limited' | 'updated';

/**
 * Brings live scores up to date when someone opens a page, so they don't depend on GitHub running
 * the scheduled workflow on time. Asks the provider only while a match is on by our own data, or
 * when picks closed at a deadline no match kicks off at any more (#641), and only once a minute for
 * everyone together.
 */
export const refreshLiveScores = async ({
  db,
  provider,
  now,
  afterScores,
}: LiveRefreshDeps): Promise<LiveRefreshOutcome> => {
  if (provider === undefined) return 'off';
  const on = await hasMatchOn(db, now, { settleHours: SETTLE_HOURS, stuckHours: STUCK_HOURS });
  if (!on && !(await hasRoundToLock(db, now))) return 'no-match';
  if (!(await consumeRequestLimit(db, LIVE_LIMIT_KEY, LIVE_LIMIT, now))) return 'limited';
  for (const competition of Object.values(COMPETITIONS)) {
    await syncLiveScores(provider, db, competition, now, { evenIfOver: true });
  }
  await afterScores();
  return 'updated';
};

/** The longest a page waits for the scores of matches that should be over. */
export const LONGEST_WAIT_MS = 4000;

export interface RefreshForPageDeps {
  /** Whether our data still has a match on that should be over (`hasOverdueMatch`). */
  readonly overdue: () => Promise<boolean>;
  /** Brings the scores up to date. Never rejects. */
  readonly update: () => Promise<void>;
  /** Runs work after the page is sent, and keeps the server up until it's done. */
  readonly afterPage: (work: () => Promise<void>) => void;
  readonly waitMs?: number;
}

/**
 * Updates scores after the page is sent, so nobody waits for the provider, except when a match
 * should be over but isn't finished in our data. The page would then call it live, so it waits for
 * the update, up to `waitMs`. A slower update still finishes after the page.
 */
export const refreshForPage = async ({
  overdue,
  update,
  afterPage,
  waitMs = LONGEST_WAIT_MS,
}: RefreshForPageDeps): Promise<void> => {
  // If the check fails, the page goes ahead as if nothing was overdue.
  if (!(await overdue().catch(() => false))) {
    afterPage(update);
    return;
  }
  const updating = update();
  afterPage(() => updating);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, waitMs);
  });
  await Promise.race([updating, waited]);
  clearTimeout(timer);
};
