import { Icon } from '../Icon/Icon.tsx';
import styles from './EmptyState.module.css';

import type { IconName } from '../Icon/icons.ts';
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  /** "No pools yet", "Couldn't load the table", "You're offline". */
  heading: string;
  /** One or two sentences: why it's empty and what to do. */
  body: string;
  /** Defaults to info. Use `close` or `clock` for errors and waiting states where it fits. */
  icon?: IconName;
  /** An optional button (Penpot `Action=yes`), e.g. Create a pool or Try again. */
  action?: ReactNode;
  /** Heading level, to fit the page outline. */
  headingLevel?: 2 | 3;
  className?: string;
}

/**
 * What a page shows instead of a list when there's nothing to list, or when it couldn't be
 * loaded (Penpot `feedback / empty-state`). Errors and offline use the same card with different
 * words, so every "nothing here" looks the same and always says what to do next.
 */
export function EmptyState({
  heading,
  body,
  icon = 'info',
  action,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3';

  return (
    <section className={[styles.empty, className].filter(Boolean).join(' ')}>
      <span className={styles.icon}>
        <Icon name={icon} />
      </span>
      <Heading className={styles.heading}>{heading}</Heading>
      <p className={styles.body}>{body}</p>
      {action !== undefined && <div className={styles.action}>{action}</div>}
    </section>
  );
}
