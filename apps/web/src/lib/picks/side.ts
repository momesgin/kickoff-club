import { placeLabel } from '@kickoff/core';

import { poolHref } from '../pools/current.ts';
import { poolLogo } from '../pools/pool-logo.ts';

import type { PoolLogoView } from '../pools/pool-logo.ts';
import type { Route } from 'next';

/** A league in the side panel on My picks (#555): where the player stands in it. */
export interface SideLeague {
  readonly poolId: string;
  readonly name: string;
  /** "1st of 10 · 94 pts", or "No round scored yet". */
  readonly meta: string;
  readonly href: Route;
  readonly logo: PoolLogoView;
}

interface SidePool {
  readonly poolId: string;
  readonly poolName: string;
  readonly competitionSlug: string;
  readonly logoVersion: string | null;
}

interface SidePlace {
  readonly poolId: string;
  readonly rank: number;
  readonly totalPoints: number;
  readonly shared: boolean;
}

const pts = (count: number) => `${String(count)} ${count === 1 ? 'pt' : 'pts'}`;

/**
 * The player's leagues for the side panel, in the order given, each with their place and points
 * after the latest scored round. A league with no scored round yet says so.
 */
export const sideLeagues = (
  pools: readonly SidePool[],
  playerCounts: ReadonlyMap<string, number>,
  places: readonly SidePlace[],
): SideLeague[] =>
  pools.map((pool) => {
    const place = places.find((candidate) => candidate.poolId === pool.poolId);
    const count = playerCounts.get(pool.poolId);
    const where =
      place &&
      `${placeLabel(place.rank, place.shared)}${count === undefined ? '' : ` of ${String(count)}`}`;
    return {
      poolId: pool.poolId,
      name: pool.poolName,
      meta: place && where ? `${where} · ${pts(place.totalPoints)}` : 'No round scored yet',
      href: poolHref(pool.poolId),
      logo: poolLogo(pool),
    };
  });
