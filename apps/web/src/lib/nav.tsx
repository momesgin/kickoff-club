import Link from 'next/link';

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

export type TabId = 'picks' | 'results' | 'table';

/** The player's tabs, in the bottom nav on phones and the header on wide screens. */
export const playerTabs: readonly BottomNavItem<TabId>[] = [
  { id: 'picks', label: 'My picks', href: '/picks', icon: 'picks' },
  { id: 'results', label: 'Results', href: '/results', icon: 'results' },
  { id: 'table', label: 'Table', href: '/table', icon: 'table' },
];
