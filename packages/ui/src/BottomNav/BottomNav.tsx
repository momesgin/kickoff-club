import { Icon } from '../Icon/Icon.tsx';
import { PlainLink } from '../shared/link.tsx';
import styles from './BottomNav.module.css';

import type { IconName } from '../Icon/icons.ts';
import type { LinkComponent, NavItem } from '../shared/link.tsx';

export interface BottomNavItem<Id extends string = string> extends NavItem<Id> {
  icon: IconName;
}

export interface BottomNavProps<Id extends string = string> {
  /**
   * The tabs, in order. Players get My picks, Results and Table; the app adds Manage for admins
   * and co-admins only.
   */
  items: readonly BottomNavItem<Id>[];
  /** The current tab's id. Leave out on pages that aren't a tab (e.g. Profile). */
  active?: Id;
  /** Renders links. Pass `next/link` in the app; defaults to a plain `<a>`. */
  linkAs?: LinkComponent;
  className?: string;
}

/**
 * The phone tab bar (Penpot `nav / bottom-nav`). It hides at 48rem and up, where `AppHeader`
 * shows the same tabs. Placement (fixed to the bottom, safe-area padding) is up to the page.
 */
export function BottomNav<Id extends string>({
  items,
  active,
  linkAs: Link = PlainLink,
  className,
}: BottomNavProps<Id>) {
  return (
    <nav className={[styles.nav, className].filter(Boolean).join(' ')} aria-label="Main">
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <Link
              href={item.href}
              className={styles.link}
              aria-current={item.id === active ? 'page' : undefined}
            >
              <Icon name={item.icon} />
              <span className={styles.label}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
