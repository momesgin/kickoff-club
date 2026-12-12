import { formatTimeLeft, placeLabel } from '@kickoff/core';

import { poolHref } from './current.ts';

import type { PoolLogoView } from './pool-logo.ts';
import type { RoundWindow } from '@kickoff/core';
import type { PoolCardProps, PoolRowProps } from '@kickoff/ui';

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
  /** The pool the player last opened, as a full card. */
  readonly current?: Omit<PoolCardProps, 'headingLevel' | 'className'>;
  /** The rest, as one-line rows. */
  readonly others: readonly Omit<PoolRowProps, 'linkAs' | 'className'>[];
}

const players = (count: number) => `${String(count)} ${count === 1 ? 'player' : 'players'}`;

const isAdmin = (pool: PoolOverview) => pool.role !== 'player';

const cardFor = (pool: PoolOverview, now: Date): NonNullable<YourPoolsView['current']> => {
  const { place, round } = pool;
  const stats = [
    ...(place
      ? [
          { value: placeLabel(place.rank, place.shared), label: 'Your rank' },
          { value: String(place.totalPoints), label: 'Points' },
        ]
      : []),
    ...(round && round.window.state !== 'empty'
      ? [
          // Just "Picked": with the round's name the label wraps and the stats stop lining up.
          { value: `${String(round.picked)} of ${String(round.total)}`, label: 'Picked' },
        ]
      : []),
  ];

  // The button always opens the pool; when picks are owed it says so, with the time left.
  let label = 'Open pool';
  if (round?.window.state === 'open' && round.picked < round.total) {
    const verb = round.picked === 0 ? 'Make' : 'Finish';
    label = `${verb} your picks · ${formatTimeLeft(round.window.deadline, now)} left`;
  }

  return {
    name: pool.poolName,
    meta: `${pool.competitionName} ${pool.seasonName} · ${players(pool.playerCount)}`,
    admin: isAdmin(pool),
    ...(stats.length > 0 && { stats }),
    action: { label, href: poolHref(pool.poolId) },
    ...(pool.logo && { logo: pool.logo }),
  };
};

const rowFor = (pool: PoolOverview): YourPoolsView['others'][number] => {
  const { place, round } = pool;
  const parts = [
    pool.competitionName,
    place
      ? `${placeLabel(place.rank, place.shared)} of ${String(pool.playerCount)}`
      : players(pool.playerCount),
  ];
  if (round?.window.state === 'open') {
    parts.push(
      round.picked === round.total
        ? `all ${String(round.total)} picked`
        : `${String(round.picked)} of ${String(round.total)} picked`,
    );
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
 * The Your pools page (Penpot `phone / your-pools`): the pool the player last opened as a card
 * with where they stand and what to do next, then their other pools as rows.
 */
export const yourPools = (
  pools: readonly PoolOverview[],
  currentId: string | undefined,
  now: Date,
): YourPoolsView => {
  const current = pools.find((pool) => pool.poolId === currentId) ?? pools[0];
  return {
    ...(current && { current: cardFor(current, now) }),
    others: pools.filter((pool) => pool !== current).map(rowFor),
  };
};
