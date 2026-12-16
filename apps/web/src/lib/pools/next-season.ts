import 'server-only';

import {
  countCarriedPlayers,
  findNextSeason,
  findNextSeasonPool,
  startNextSeason,
} from '@kickoff/db';
import { describeEmailError, newSeasonEmail } from '@kickoff/email';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { emailSender } from '../email.ts';
import { poolHref } from './current.ts';

import type { StartNextSeasonResult } from '@kickoff/db';

/** What a finished pool's Matchweek tab offers about the next season (#413). */
export type NextSeasonOffer =
  /** The next season's pool exists, so everyone who runs this one can open it. */
  | { readonly kind: 'started'; readonly poolId: string; readonly seasonName: string }
  /** The admin can start it: its fixtures are out. */
  | { readonly kind: 'ready'; readonly seasonName: string; readonly players: number }
  /** Nothing to start yet, or only the admin may. */
  | { readonly kind: 'none' };

export const nextSeasonOffer = async (
  poolId: string,
  admin: boolean,
  now: Date,
): Promise<NextSeasonOffer> => {
  const { db } = database();
  const started = await findNextSeasonPool(db, poolId);
  if (started) return { kind: 'started', ...started };
  if (!admin) return { kind: 'none' };
  const season = await findNextSeason(db, poolId, now.toISOString().slice(0, 10));
  if (!season) return { kind: 'none' };
  return {
    kind: 'ready',
    seasonName: season.seasonName,
    players: await countCarriedPlayers(db, poolId),
  };
};

/**
 * Starts the next season of a finished pool if `admin` runs it, then emails each player carried
 * over. The new pool has committed by then, so an email that fails is logged and the pool stays.
 */
export const startNextSeasonAndTellPlayers = async (
  admin: { readonly id: string; readonly name: string },
  pool: { readonly poolId: string; readonly poolName: string },
): Promise<StartNextSeasonResult> => {
  const result = await startNextSeason(database().db, {
    poolId: pool.poolId,
    adminId: admin.id,
    now: new Date(),
  });
  if (result.status !== 'started') return result;

  const sender = emailSender();
  const poolUrl = new URL(poolHref(result.poolId), env().appUrl).toString();
  const leaveUrl = new URL(`/leagues/${result.poolId}/leave`, env().appUrl).toString();
  const results = await Promise.allSettled(
    result.players.map(async ({ email }) => {
      await sender.send(
        await newSeasonEmail({
          to: email,
          adminName: admin.name,
          poolName: pool.poolName,
          seasonName: result.seasonName,
          poolUrl,
          leaveUrl,
        }),
      );
    }),
  );
  const reasons = results.flatMap((sent) =>
    sent.status === 'rejected' ? [describeEmailError(sent.reason)] : [],
  );
  if (reasons.length > 0) {
    // describeEmailError never quotes an address: other errors give their name only.
    console.error(
      `New-season emails not sent (${String(reasons.length)} of ${String(results.length)}):`,
      [...new Set(reasons)].join('; '),
    );
  }
  return result;
};
