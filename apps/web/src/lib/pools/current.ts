import { poolLogo } from './pool-logo.ts';

import type { PoolLogoView } from './pool-logo.ts';
import type { Route } from 'next';

/** A tab inside a league: its table, or everyone's picks round by round. */
export type LeagueTab = 'table' | 'everyone';

/**
 * A league's tab, e.g. `/pools/<id>/table`. `rest` goes after it: `/pools/<id>/everyone/15`. Typed
 * as a route: every tab exists under `/pools/[poolId]`, and callers only add a round number.
 */
export const poolHref = (poolId: string, tab: LeagueTab = 'table', rest = ''): Route =>
  `/leagues/${poolId}/${tab}${rest}` as Route;

/** You against another player of the league (#597). */
export const compareHref = (poolId: string, membershipId: string): Route =>
  `/leagues/${poolId}/compare/${membershipId}` as Route;

/** My picks: one page for every league (#446). */
export const picksHref: Route = '/picks';

/** Results, or one round's results: one page for every league (#446). */
export const resultsHref = (roundNumber?: number): Route =>
  (roundNumber === undefined ? '/results' : `/results/${String(roundNumber)}`) as Route;

interface NamedPool {
  readonly poolId: string;
  readonly poolName: string;
  readonly role?: 'admin' | 'co_admin' | 'player';
  readonly competitionSlug: string;
  readonly logoVersion: string | null;
}

/** What the band at the top of a league's pages shows. */
export interface LeagueView {
  readonly poolId: string;
  readonly poolName: string;
  readonly logo: PoolLogoView;
  /** Admins and co-admins get the Manage tab. */
  readonly admin: boolean;
}

const pickStyleNames = { score: 'Score picks', home_away: 'Home or Away picks' } as const;
const roleLines = { admin: 'You are admin', co_admin: 'You are co-admin' } as const;

/**
 * The line under a league's name on wide screens (#723): "10 players · Home or Away picks · You
 * are admin". A player's role goes without saying.
 */
export const leagueMeta = ({
  players,
  pickStyle,
  role,
}: {
  readonly players?: number;
  readonly pickStyle: keyof typeof pickStyleNames;
  readonly role: 'admin' | 'co_admin' | 'player';
}): string =>
  [
    players === undefined
      ? undefined
      : `${String(players)} ${players === 1 ? 'player' : 'players'}`,
    pickStyleNames[pickStyle],
    role === 'player' ? undefined : roleLines[role],
  ]
    .filter(Boolean)
    .join(' · ');

/** The league band's props, and nothing more: no membership id or the rest of the pool row. */
export const leagueOf = (pool: NamedPool): LeagueView => ({
  poolId: pool.poolId,
  poolName: pool.poolName,
  logo: poolLogo(pool),
  admin: pool.role !== undefined && pool.role !== 'player',
});
