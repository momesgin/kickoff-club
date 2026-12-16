'use server';

import { consumeRequestLimit, listPlayerPools } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../lib/pools/log-activity.ts';
import { startNextSeasonAndTellPlayers } from '../../../../../../lib/pools/next-season.ts';
import { remindPlayers } from '../../../../../../lib/pools/remind.ts';

import type { RemindResult } from '../../../../../../lib/pools/remind.ts';

const ids = z.array(z.uuid()).min(1).max(100);

/** Ten presses an hour per admin: each player still gets at most one email a round. */
const REMIND_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

/**
 * Remind (one player) or Remind all (#43). Admins and co-admins both may. A server action is a
 * public endpoint, so the role is checked again here; who may be reminded is worked out again
 * from the database, never taken from the page.
 */
export async function remindAction(
  poolId: string,
  membershipIds: readonly string[],
): Promise<RemindResult | 'rate-limited'> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const parsed = ids.safeParse(membershipIds);
  const { db } = database();
  const pool = (await listPlayerPools(db, user.id)).find((p) => p.poolId === poolId);
  if (!parsed.success || !pool || pool.role === 'player') return { sent: 0, failed: 0 };
  if (await isPoolFinished(poolId)) return { sent: 0, failed: 0 };

  const now = new Date();
  if (!(await consumeRequestLimit(db, `manual-reminders:${user.id}`, REMIND_LIMIT, now))) {
    return 'rate-limited';
  }
  const result = await remindPlayers(user, pool, parsed.data, now);
  if (result.sent > 0) {
    await logActivity(poolId, user.id, { kind: 'reminder_sent', players: result.sent });
  }
  revalidatePath(`/leagues/${poolId}/manage/matchweek`);
  return result;
}

/** An error to show, or nothing yet. A start that works leaves the page. */
export type StartNextSeasonState = { readonly error: string } | null;

const notStarted = {
  'not-admin': 'Only the admin can start the next season.',
  'not-finished': 'This season isn’t over yet.',
  'no-next-season': 'The next season’s fixtures aren’t out yet.',
} as const;

/**
 * Starts the next season of a finished pool (#413) and emails the players carried over. Bound to
 * the pool. A second press, or another tab, opens the pool the first one made.
 */
export async function startNextSeasonAction(
  poolId: string,
  _previous: StartNextSeasonState,
  _form: FormData,
): Promise<StartNextSeasonState> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  if (pool?.role !== 'admin') return { error: notStarted['not-admin'] };
  const result = await startNextSeasonAndTellPlayers({ id: user.id, name: user.name }, pool);
  if (result.status !== 'started' && result.status !== 'already-started') {
    return { error: notStarted[result.status] };
  }
  // Every page that lists the admin's pools (the switcher, Your pools) has changed.
  revalidatePath('/', 'layout');
  redirect(`/leagues/${result.poolId}/manage/members`);
}
