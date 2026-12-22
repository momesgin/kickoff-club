'use client';

import { SubTabs } from '@kickoff/ui';
import { useSelectedLayoutSegment } from 'next/navigation';

import { AppLink } from '../../../../lib/nav.tsx';
import styles from './manage.module.css';

export type ManageTab = 'matchweek' | 'members' | 'settings' | 'activity';

interface ManageTabsProps {
  readonly poolId: string;
  readonly admin: boolean;
}

/** Matchweek, Members, Settings (admins only) and Activity, and the one showing now. */
const useManageItems = ({ poolId, admin }: ManageTabsProps) => {
  const active = (useSelectedLayoutSegment() ?? 'matchweek') as ManageTab;
  const base = `/leagues/${poolId}/manage`;
  const items = [
    { id: 'matchweek' as const, label: 'Matchweek', href: `${base}/matchweek` },
    { id: 'members' as const, label: 'Members', href: `${base}/members` },
    ...(admin ? [{ id: 'settings' as const, label: 'Settings', href: `${base}/settings` }] : []),
    { id: 'activity' as const, label: 'Activity', href: `${base}/activity` },
  ];
  return { active, items };
};

/**
 * Matchweek, Members, Settings and Activity. The shared layout keeps these on screen between the
 * pages, so the picked box slides to the new tab (#295). The current tab comes from the URL.
 */
export function ManageTabs(props: ManageTabsProps) {
  const { active, items } = useManageItems(props);
  return <SubTabs label="Manage" items={items} active={active} linkAs={AppLink} />;
}

/**
 * The same pages as a menu on the left, on wide screens in place of the tabs (#557). The same
 * links, so keyboard and screen reader use stay the same.
 */
export function ManageMenu(props: ManageTabsProps) {
  const { active, items } = useManageItems(props);
  return (
    <nav aria-label="Manage">
      <ul className={styles.menuList}>
        {items.map((item) => (
          <li key={item.id}>
            <AppLink
              href={item.href}
              className={styles.menuItem}
              aria-current={item.id === active ? 'page' : undefined}
            >
              {item.label}
            </AppLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
