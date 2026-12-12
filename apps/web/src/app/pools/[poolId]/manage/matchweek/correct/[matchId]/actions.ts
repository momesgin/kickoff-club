'use server';

import {
  findCorrectableMatch,
  listPlayerPools,
  removeCorrection,
  saveCorrection,
} from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../../lib/db.ts';
import { parseCorrection, scoreLine } from '../../../../../../../lib/pools/corrections.ts';
import { logActivity } from '../../../../../../../lib/pools/log-activity.ts';
import { rescorePool } from '../../../../../../../lib/pools/rescore.ts';

export type CorrectionResult = { readonly error: string } | null;

/**
 * The signed-in admin or co-admin of this pool, and the match if the pool may correct it. A server
 * action is a public endpoint, so both are checked again here.
 */
const check = async (poolId: string, matchId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const { db } = database();
  const pool = (await listPlayerPools(db, user.id)).find((p) => p.poolId === poolId);
  if (!pool || pool.role === 'player') return null;
  const now = new Date();
  const match = await findCorrectableMatch(db, poolId, matchId, now);
  return match ? { user, match, now, db } : null;
};

/** Every page that shows points or results draws again after a change. */
const refresh = (poolId: string) => {
  revalidatePath(`/pools/${poolId}`, 'layout');
  revalidatePath('/pools');
};

/**
 * Saves the correct-result form (#44): a corrected score, or postponed, or void, with a reason.
 * Then the pool's table is worked out again and the change goes in the activity log.
 */
export async function correctResult(
  poolId: string,
  matchId: string,
  _state: CorrectionResult,
  form: FormData,
): Promise<CorrectionResult> {
  const checked = await check(poolId, matchId);
  if (!checked) return { error: 'This match can’t be corrected.' };
  const parsed = parseCorrection(form);
  if (!parsed.ok) return { error: parsed.error };
  const { user, match, now, db } = checked;
  const { kind, homeScore, awayScore, reason } = parsed.value;

  const saved = await saveCorrection(db, {
    poolId,
    matchId,
    kind,
    homeScore,
    awayScore,
    reason,
    correctedBy: user.id,
    now,
  });
  if (!saved) return { error: 'This match can’t be corrected.' };
  await rescorePool(db, poolId);
  await logActivity(poolId, user.id, {
    kind: 'result_corrected',
    match: `${match.home} v ${match.away}`,
    change: kind,
    score: homeScore === null || awayScore === null ? null : scoreLine(homeScore, awayScore),
    feed:
      match.homeScore === null || match.awayScore === null
        ? null
        : scoreLine(match.homeScore, match.awayScore),
    reason,
  });
  refresh(poolId);
  redirect(`/pools/${poolId}/manage/matchweek`);
}

/** "Use data feed again" (#44): takes the pool's correction off and scores from the feed again. */
export async function revertToFeed(poolId: string, matchId: string): Promise<CorrectionResult> {
  const checked = await check(poolId, matchId);
  if (!checked) return { error: 'This match can’t be changed.' };
  const { user, match, db } = checked;
  if (await removeCorrection(db, poolId, matchId)) {
    await rescorePool(db, poolId);
    await logActivity(poolId, user.id, {
      kind: 'result_reverted',
      match: `${match.home} v ${match.away}`,
    });
    refresh(poolId);
  }
  redirect(`/pools/${poolId}/manage/matchweek`);
}
