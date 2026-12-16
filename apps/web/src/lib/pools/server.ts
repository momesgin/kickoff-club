import 'server-only';

import { findCurrentRound, isSeasonFinished, listPlayerPools } from '@kickoff/db';
import { notFound } from 'next/navigation';

import { database } from '../db.ts';
import { chooseSeason } from './season.ts';

import type { PlayerPool } from '@kickoff/db';

export interface PlayerPools {
  /** Every league the player is in. */
  readonly pools: readonly PlayerPool[];
  /** The one to show. */
  readonly pool: PlayerPool;
}

/**
 * The league a page's URL names, with the player's other leagues. Not found unless the player is
 * an active member, so a pool id gives nothing away to anyone outside it.
 */
export const loadPool = async (userId: string, poolId: string): Promise<PlayerPools> => {
  const pools = await listPlayerPools(database().db, userId);
  const pool = pools.find((candidate) => candidate.poolId === poolId);
  if (!pool) notFound();
  return { pools, pool };
};

export interface PlayerSeason {
  readonly seasonId: string;
  /** The player's leagues in that season, A to Z. One pick counts in all of them. */
  readonly pools: readonly [PlayerPool, ...PlayerPool[]];
  /** Every match of the season is over. */
  readonly finished: boolean;
}

/**
 * The season My picks and Results show, with the player's leagues in it (#446). Undefined for a
 * player in no league.
 */
export const loadPlayerSeason = async (
  userId: string,
  now: Date,
): Promise<PlayerSeason | undefined> => {
  const { db } = database();
  const pools = await listPlayerPools(db, userId);
  const seasonIds = [...new Set(pools.map((pool) => pool.seasonId))];
  const seasons = await Promise.all(
    seasonIds.map(async (seasonId) => {
      const [finished, round] = await Promise.all([
        isSeasonFinished(db, seasonId),
        // One season is the usual case, and its round is all that's needed then.
        seasonIds.length > 1 ? findCurrentRound(db, seasonId, now) : null,
      ]);
      return {
        seasonId,
        finished,
        ...(round?.window.state === 'open' && { openDeadline: round.window.deadline }),
      };
    }),
  );
  const season = chooseSeason(seasons);
  if (!season) return undefined;
  const [first, ...rest] = pools.filter((pool) => pool.seasonId === season.seasonId);
  // chooseSeason only picks among the seasons of these pools, so the season has one at least.
  if (!first) return undefined;
  return { seasonId: season.seasonId, pools: [first, ...rest], finished: season.finished };
};
