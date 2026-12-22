import { headerBandClassName } from '@kickoff/ui';

import styles from './page-title.module.css';

import type { ReactNode } from 'react';

export interface PageTitleProps {
  /** The page's name, the same as its tab: "My picks", "Results", "Table", "Manage". */
  readonly title: string;
  /** Sits right after the title, e.g. the Live badge. */
  readonly badge?: ReactNode;
  /** A short line at the end of the row, e.g. "Matchweek 16" or "updated 5 min ago". */
  readonly aside?: ReactNode;
  /** A one-line note under the title, e.g. "See how your picks did, matchweek by matchweek." */
  readonly subtitle?: string;
  /** Keep the phone layout on wide screens: the title and aside stay in view. */
  readonly sameOnWide?: boolean;
  /** A second row under the title, e.g. the matchweek switcher. */
  readonly children?: ReactNode;
  readonly className?: string;
}

/**
 * The title row at the top of each pool page (#257). On phones it is a small title in the dark
 * band under the top bar, the same on every page. On wide screens the header's tabs already say
 * where you are, so the title is only read by screen readers, the subtitle goes, and the badge
 * and aside stay, unless the page asks for the phone layout (`sameOnWide`).
 */
export function PageTitle({
  title,
  badge,
  aside,
  subtitle,
  sameOnWide = false,
  children,
  className,
}: PageTitleProps) {
  return (
    <div
      className={[
        styles.band,
        headerBandClassName('phone'),
        sameOnWide && styles.sameOnWide,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.row}>
        <h1 className={styles.title}>{title}</h1>
        {badge}
        {aside !== undefined && <p className={styles.aside}>{aside}</p>}
      </div>
      {subtitle !== undefined && (
        <p className={styles.subtitle} dir="auto">
          {subtitle}
        </p>
      )}
      {children}
    </div>
  );
}
