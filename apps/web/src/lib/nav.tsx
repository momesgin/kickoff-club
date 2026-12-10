import Link from 'next/link';

import { poolHref } from './pools/current.ts';

import type { PoolTab } from './pools/current.ts';
import type { BottomNavItem, LinkProps } from '@kickoff/ui';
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

export type TabId = PoolTab | 'manage';

/**
 * A pool's tabs, in the bottom nav on phones and the header on wide screens. Admins and
 * co-admins get a fourth, Manage.
 */
export const playerTabs = (poolId: string, admin = false): readonly BottomNavItem<TabId>[] => [
  { id: 'picks', label: 'My picks', href: poolHref(poolId, 'picks'), icon: 'picks' },
  { id: 'results', label: 'Results', href: poolHref(poolId, 'results'), icon: 'results' },
  { id: 'table', label: 'Table', href: poolHref(poolId, 'table'), icon: 'table' },
  ...(admin
    ? [{ id: 'manage', label: 'Manage', href: `/pools/${poolId}/manage`, icon: 'manage' } as const]
    : []),
];
