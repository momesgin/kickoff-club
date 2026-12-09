import { Icon } from '../Icon/Icon.tsx';
import styles from './Notice.module.css';

import type { IconName } from '../Icon/icons.ts';
import type { ReactNode } from 'react';

export type NoticeKind = 'info' | 'warning' | 'danger';

export interface NoticeProps {
  children: ReactNode;
  /**
   * The Penpot `Kind`: `danger` for something that failed (picks not sent), `warning` for a
   * change to know about (match postponed), `info` for reassurance (picks are encrypted).
   */
  kind?: NoticeKind;
  /** Defaults per kind: info circle for danger, clock for warning, lock for info. */
  icon?: IconName;
  /** Shows a close button (Penpot `Dismissible=yes`). */
  onDismiss?: () => void;
  /**
   * Announce it as soon as it appears. Use for notices that show up after the page loaded (a
   * failed submit, going offline); leave off for notices that are part of the page.
   */
  live?: boolean;
  className?: string;
}

const defaultIcons: Record<NoticeKind, IconName> = {
  danger: 'info',
  warning: 'clock',
  info: 'lock',
};

/** A message inside the page, e.g. "Your picks could not be sent" (Penpot `feedback / notice`). */
export function Notice({
  children,
  kind = 'info',
  icon,
  onDismiss,
  live = false,
  className,
}: NoticeProps) {
  // Failures interrupt (alert); everything else waits its turn (status).
  const role = live ? (kind === 'danger' ? 'alert' : 'status') : undefined;

  return (
    <div className={[styles.notice, styles[kind], className].filter(Boolean).join(' ')} role={role}>
      <Icon name={icon ?? defaultIcons[kind]} className={styles.icon} />
      <div className={styles.message}>{children}</div>
      {onDismiss && (
        <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss">
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
