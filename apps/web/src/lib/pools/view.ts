import { formatTimeLeft, placeLabel } from '@kickoff/core';

import { poolHref } from './current.ts';

import type { PoolLogoView } from './pool-logo.ts';
import type { RoundWindow } from '@kickoff/core';
import type { PoolRowProps } from '@kickoff/ui';

/** What the Your pools page knows about one of the player's pools. */
export interface PoolOverview {
  readonly poolId: string;
  readonly poolName: string;
  readonly role: 'admin' | 'co_admin' | 'player';
  readonly competitionName: string;
  readonly seasonName: string;
  readonly playerCount: number;
  /** The pool's logo: its picture or its competition's trophy. */
  readonly logo?: PoolLogoView;
  /** Place after the latest scored round; undefined before the first one. */
  readonly place?: {
    readonly rank: number;
    readonly totalPoints: number;
    readonly shared: boolean;
  };
  /** The round to pick now and how many of its matches the player has picked. */
  readonly round?: {
    readonly window: RoundWindow;
    readonly picked: number;
    readonly total: number;
  };
}

export interface YourPoolsView {
  /** Every pool as a one-line row, the one the player last opened first. */
  readonly rows: readonly Omit<PoolRowProps, 'linkAs' | 'className'>[];
}

const players = (count: number) => `${String(count)} ${count === 1 ? 'player' : 'players'}`;

const isAdmin = (pool: PoolOverview) => pool.role !== 'player';

const rowFor = (pool: PoolOverview, now: Date): YourPoolsView['rows'][number] => {
  const { place, round } = pool;
  const parts = [
    pool.competitionName,
    place
      ? `${placeLabel(place.rank, place.shared)} of ${String(pool.playerCount)}`
      : players(pool.playerCount),
  ];
  if (round?.window.state === 'open') {
    if (round.picked === round.total) {
      parts.push(`all ${String(round.total)} picked`);
    } else {
      // Picks are owed, so the row also says how long is left to make them.
      parts.push(
        `${String(round.picked)} of ${String(round.total)} picked`,
        `${formatTimeLeft(round.window.deadline, now)} left`,
      );
    }
  }
  return {
    name: pool.poolName,
    meta: parts.join(' · '),
    href: poolHref(pool.poolId),
    admin: isAdmin(pool),
    ...(pool.logo && { logo: pool.logo }),
  };
};

/**
 * The Your pools page: every pool as a small row of the same size, so no pool looks more
 * important than the others. The pool the player last opened comes first.
 */
export const yourPools = (
  pools: readonly PoolOverview[],
  currentId: string | undefined,
  now: Date,
): YourPoolsView => {
  const current = pools.find((pool) => pool.poolId === currentId) ?? pools[0];
  const ordered = current ? [current, ...pools.filter((pool) => pool !== current)] : [];
  return { rows: ordered.map((pool) => rowFor(pool, now)) };
};
