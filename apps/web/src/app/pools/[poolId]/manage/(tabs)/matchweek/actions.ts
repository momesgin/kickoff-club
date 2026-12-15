'use server';

import { consumeRequestLimit, listPlayerPools } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../lib/pools/log-activity.ts';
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
  revalidatePath(`/pools/${poolId}/manage/matchweek`);
  return result;
}
