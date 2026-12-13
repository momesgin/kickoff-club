import styles from '../SegmentedControl/SegmentedControl.module.css';
import { PlainLink } from '../shared/link.tsx';
import motion from '../shared/motion.module.css';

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
 * Second-level tabs inside a section, e.g. Manage › Matchweek, Members, Settings. They look like
 * the SegmentedControl (#285), but each tab is its own page, so these are links with
 * `aria-current`, not radio buttons or an ARIA tablist (which are for choices made in place).
 */
export function SubTabs<Id extends string>({
  label,
  items,
  active,
  linkAs: Link = PlainLink,
  className,
}: SubTabsProps<Id>) {
  return (
    <nav
      className={[styles.group, motion.settle, className].filter(Boolean).join(' ')}
      aria-label={label}
    >
      <div className={styles.track}>
        <span className={styles.thumb} aria-hidden="true" />
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={styles.segment}
            aria-current={item.id === active ? 'page' : undefined}
          >
            <span className={styles.text}>{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
