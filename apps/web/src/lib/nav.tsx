import Link from 'next/link';

import { picksHref, poolHref, resultsHref } from './pools/current.ts';

import type { BottomNavItem, LinkProps, NavItem } from '@kickoff/ui';
import type { Route } from 'next';

/**
 * next/link for the shared components' `linkAs`. They take plain string hrefs; the app's tab
 * hrefs below are its own routes, so the cast to a typed route is safe.
 */
export function AppLink({ href, children, ...props }: LinkProps) {
  return (
    <Link href={href as Route} {...props}>
      {children}
    </Link>
  );
}

export type MainTab = 'picks' | 'results' | 'leagues';

/**
 * The app's main tabs, in the bottom nav on phones and the header on wide screens. They are the
 * same for every player: one pick counts in every league, so no league is chosen here (#446).
 */
export const mainTabs: readonly BottomNavItem<MainTab>[] = [
  { id: 'picks', label: 'My picks', href: picksHref, icon: 'picks' },
  { id: 'results', label: 'Results', href: resultsHref(), icon: 'results' },
  { id: 'leagues', label: 'Leagues', href: '/leagues', icon: 'table' },
];

export type LeagueTabId = 'table' | 'everyone' | 'manage';

/**
 * The tabs inside a league. Admins and co-admins get a third, Manage. It links to Matchweek, the
 * page Manage opens on, not to `/manage`: that address is a redirect, which the app can't follow
 * in place, so it would load the whole page again.
 */
export const leagueTabs = (poolId: string, admin = false): readonly NavItem<LeagueTabId>[] => [
  { id: 'table', label: 'Table', href: poolHref(poolId, 'table') },
  { id: 'everyone', label: 'Picks', href: poolHref(poolId, 'everyone') },
  ...(admin
    ? [{ id: 'manage', label: 'Manage', href: `/leagues/${poolId}/manage/matchweek` } as const]
    : []),
];
