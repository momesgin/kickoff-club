import { placeLabel } from '@kickoff/core';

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

/** A line of a league's ⋮ menu: a page to go to. */
export interface PoolMenuItem {
  readonly label: string;
  readonly href: string;
  /** Shown in red, last in the menu. */
  readonly danger?: true;
  /** Invite players: a popup over Members on wide screens (#708). */
  readonly invite?: true;
}

/** A row of Your pools, with its ⋮ menu (#438, #681). */
export type PoolListRow = Omit<
  PoolRowProps,
  'linkAs' | 'className' | 'onOptions' | 'action' | 'footer'
> & {
  readonly href: string;
  readonly menu: readonly PoolMenuItem[];
  /** What the card shows under the name on wide screens (#556). */
  readonly stats?: PoolStats;
};

/** Where the player stands in a league and their picks for its round, on wide screens (#556). */
export interface PoolStats {
  /** "1st", "=5th": after the latest scored round. */
  readonly place?: string;
  readonly points?: number;
  /** "All 10 picks in", "3 of 10 picked": while the round is open. */
  readonly picks?: string;
}

export interface YourPoolsView {
  /**
   * Private leagues as one-line rows: those still owing picks (soonest deadline first), then the
   * rest in the order given (A to Z).
   */
  readonly rows: readonly PoolListRow[];
  /** How many rows show before "Show all": all of them, or the first few when there are many. */
  readonly shown: number;
  /** Public leagues, listed after the private ones: Kickoff Club's own, like EPL, come first. */
  readonly publicRows: YourPoolsView['rows'];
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

/**
 * The league's ⋮ menu (#681): its tabs, inviting players for admins, and leaving. Everyone is in a
 * league like EPL, so nobody is invited to it, and it can be left only once its season is over
 * (#450). A finished league takes no new players (#412).
 */
const menuOf = (pool: PoolOverview): readonly PoolMenuItem[] => {
  const own = pool.kind === 'competition';
  const page = (path: string) => `/leagues/${pool.poolId}/${path}`;
  return [
    { label: 'Table', href: poolHref(pool.poolId, 'table') },
    { label: 'Picks', href: poolHref(pool.poolId, 'everyone') },
    ...(isAdmin(pool)
      ? [
          ...(own || pool.finished
            ? []
            : [{ label: 'Invite players', href: page('invite'), invite: true } as const]),
          { label: 'Manage', href: page('manage/matchweek') },
        ]
      : []),
    ...(own && !pool.finished
      ? []
      : [{ label: 'Leave league', href: page('leave'), danger: true } as const]),
  ];
};

/** The deadline of the round the player still owes picks for, if any. */
const owedBy = ({ round }: PoolOverview) =>
  round?.window.state === 'open' && round.picked < round.total ? round.window.deadline : undefined;

/** Leagues still owing picks first, soonest deadline first, then the rest in the order given. */
const owingFirst = (pools: readonly PoolOverview[]): PoolOverview[] => {
  const time = (pool: PoolOverview) => owedBy(pool)?.getTime() ?? Infinity;
  return pools.toSorted((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b)));
};

/** The card's place, points and picks on wide screens (#556), or nothing to show. */
const statsOf = (pool: PoolOverview): PoolStats | undefined => {
  const { place, round } = pool;
  const picks =
    !pool.finished && round?.window.state === 'open' && round.total > 0
      ? round.picked === round.total
        ? `All ${String(round.total)} picks in`
        : `${String(round.picked)} of ${String(round.total)} picked`
      : undefined;
  if (!place && picks === undefined) return undefined;
  return {
    ...(place && { place: placeLabel(place.rank, place.shared), points: place.totalPoints }),
    ...(picks !== undefined && { picks }),
  };
};

/** A league as a row: its name, and only its player count under it (#546). */
const rowFor = (pool: PoolOverview): YourPoolsView['rows'][number] => ({
  name: pool.poolName,
  meta: players(pool.playerCount),
  href: poolHref(pool.poolId),
  menu: menuOf(pool),
  admin: isAdmin(pool),
  access: accessOf(pool),
  ...(pool.logo && { logo: pool.logo }),
  ...(statsOf(pool) && { stats: statsOf(pool) }),
});

/**
 * The Leagues page: every league as a small row of the same size, so no league looks more
 * important than the others, with its player count under the name. Private leagues come first,
 * then Kickoff Club's own, then other public ones (#677). In each group, leagues that still owe
 * picks come first. With many private leagues only those and the first few show (#414). Leagues
 * whose season is over go to a list of their own (#412).
 */
export const yourPools = (overviews: readonly PoolOverview[]): YourPoolsView => {
  const current = overviews.filter((pool) => !pool.finished);
  const privates = owingFirst(current.filter((pool) => accessOf(pool) === 'private'));
  const publics = current.filter((pool) => accessOf(pool) === 'public');
  const finished = overviews.filter((pool) => pool.finished).map(rowFor);
  return {
    rows: privates.map(rowFor),
    shown: shownOf(privates.length, privates.filter((pool) => owedBy(pool)).length),
    publicRows: [
      ...owingFirst(publics.filter((pool) => pool.kind === 'competition')),
      ...owingFirst(publics.filter((pool) => pool.kind !== 'competition')),
    ].map(rowFor),
    finished,
    finishedShown: shownOf(finished.length),
  };
};
