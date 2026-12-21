import { formatTimeLeft, placeLabel } from '@kickoff/core';

import { poolHref } from './current.ts';

import type { PoolLogoView } from './pool-logo.ts';
import type { RoundWindow } from '@kickoff/core';
import type { PoolRowProps } from '@kickoff/ui';

/** What the Your pools page knows about one of the player's pools. */
export interface PoolOverview {
  readonly poolId: string;
  readonly poolName: string;
  /** A league that Kickoff Club runs, like EPL, can't be left before its season ends (#450). */
  readonly kind?: 'private' | 'competition';
  /** Who can join a league someone made (#527). Left out, it counts as private. */
  readonly visibility?: 'private' | 'public';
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
  /** The pool's season is over (#411), so the pool is read-only (#412). */
  readonly finished?: boolean;
  /** The round to pick now and how many of its matches the player has picked. */
  readonly round?: {
    readonly window: RoundWindow;
    readonly picked: number;
    readonly total: number;
  };
}

/**
 * A row of Your pools, with where its menu's Leave pool goes (#438). None for a league like EPL
 * whose season is still on (#450).
 */
export type PoolListRow = Omit<PoolRowProps, 'linkAs' | 'className' | 'onOptions' | 'action'> & {
  readonly href: string;
  readonly leaveHref?: string;
};

export interface YourPoolsView {
  /**
   * Every pool as a one-line row: those still owing picks (soonest deadline first), then the rest
   * in the order given (A to Z).
   */
  readonly rows: readonly PoolListRow[];
  /** How many rows show before "Show all": all of them, or the first few when there are many. */
  readonly shown: number;
  /** Pools whose season is over (#412), in the order given (A to Z). */
  readonly finished: YourPoolsView['rows'];
  /** How many finished rows show before "Show all", by the same rule as the rows above. */
  readonly finishedShown: number;
}

/** With more pools than this, only the first few show (#414). */
const ALL_UP_TO = 8;
const FIRST_FEW = 6;

/** All the rows up to 8; with more, the first 6, or more when `mustShow` rows can't be hidden. */
const shownOf = (count: number, mustShow = 0) =>
  count <= ALL_UP_TO ? count : Math.max(FIRST_FEW, mustShow);

const players = (count: number) => `${String(count)} ${count === 1 ? 'player' : 'players'}`;

const isAdmin = (pool: PoolOverview) => pool.role !== 'player';

/** The Private or Public badge (#528). Anyone can join EPL, so it shows as public. */
const accessOf = (pool: PoolOverview): 'private' | 'public' =>
  pool.kind === 'competition' || pool.visibility === 'public' ? 'public' : 'private';

const leaveHref = (poolId: string) => `/leagues/${poolId}/leave`;

/** The deadline of the round the player still owes picks for, if any. */
const owedBy = ({ round }: PoolOverview) =>
  round?.window.state === 'open' && round.picked < round.total ? round.window.deadline : undefined;

const rowFor = (pool: PoolOverview, now: Date): YourPoolsView['rows'][number] => {
  const { place, round } = pool;
  const parts = [
    pool.competitionName,
    ...(place
      ? [
          `${placeLabel(place.rank, place.shared)} of ${String(pool.playerCount)}`,
          `${String(place.totalPoints)} ${place.totalPoints === 1 ? 'pt' : 'pts'}`,
        ]
      : [players(pool.playerCount)]),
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
    ...(pool.kind !== 'competition' && { leaveHref: leaveHref(pool.poolId) }),
    admin: isAdmin(pool),
    access: accessOf(pool),
    ...(pool.logo && { logo: pool.logo }),
  };
};

/** "Premier League 2026/27 · Finished 3rd of 12", or the player count before any round counted. */
const finishedRowFor = (pool: PoolOverview): YourPoolsView['rows'][number] => ({
  name: pool.poolName,
  meta: [
    `${pool.competitionName} ${pool.seasonName}`,
    pool.place
      ? `Finished ${placeLabel(pool.place.rank, pool.place.shared)} of ${String(pool.playerCount)}`
      : `Finished · ${players(pool.playerCount)}`,
  ].join(' · '),
  href: poolHref(pool.poolId),
  leaveHref: leaveHref(pool.poolId),
  admin: isAdmin(pool),
  access: accessOf(pool),
  ...(pool.logo && { logo: pool.logo }),
});

/**
 * The Leagues page: every league as a small row of the same size, so no league looks more
 * important than the others, with the player's place and points in it. Leagues that still owe
 * picks come first. With many leagues only those and the first few show (#414). Leagues whose
 * season is over go to a list of their own (#412).
 */
export const yourPools = (overviews: readonly PoolOverview[], now: Date): YourPoolsView => {
  const pools = overviews.filter((pool) => !pool.finished);
  const owing = pools
    .flatMap((pool) => {
      const deadline = owedBy(pool);
      return deadline ? [{ pool, deadline }] : [];
    })
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
    .map(({ pool }) => pool);
  const rest = pools.filter((pool) => !owing.includes(pool));
  const ordered = [...owing, ...rest];
  const finished = overviews.filter((pool) => pool.finished).map(finishedRowFor);
  return {
    rows: ordered.map((pool) => rowFor(pool, now)),
    shown: shownOf(ordered.length, ordered.length - rest.length),
    finished,
    finishedShown: shownOf(finished.length),
  };
};
