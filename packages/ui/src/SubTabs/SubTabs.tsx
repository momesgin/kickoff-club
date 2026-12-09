import { PlainLink } from '../shared/link.tsx';
import styles from './SubTabs.module.css';

import type { LinkComponent, NavItem } from '../shared/link.tsx';

export interface SubTabsProps<Id extends string = string> {
  /** What the tabs switch between, read by screen readers (e.g. "Manage"). */
  label: string;
  items: readonly NavItem<Id>[];
  /** The current tab's id. */
  active: Id;
  /** Renders links. Pass `next/link` in the app; defaults to a plain `<a>`. */
  linkAs?: LinkComponent;
  className?: string;
}

/**
 * Second-level tabs inside a section, e.g. Manage › Matchweek, Members, Settings, Activity (Penpot
 * `nav / sub-tabs`). Each tab is its own page, so these are links with `aria-current`, not an
 * ARIA tablist (which is for panels switched in place).
 */
export function SubTabs<Id extends string>({
  label,
  items,
  active,
  linkAs: Link = PlainLink,
  className,
}: SubTabsProps<Id>) {
  return (
    <nav className={[styles.subTabs, className].filter(Boolean).join(' ')} aria-label={label}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <Link
              href={item.href}
              className={styles.tab}
              aria-current={item.id === active ? 'page' : undefined}
            >
              <span className={styles.label} data-label={item.label}>
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
