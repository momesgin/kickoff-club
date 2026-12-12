import { Icon } from '../Icon/Icon.tsx';
import styles from './SettingsDisclosure.module.css';

import type { ReactNode } from 'react';

export interface SettingsDisclosureProps {
  label: string;
  /** A line under the label that explains the setting or shows its value. */
  hint?: string;
  /** The current value, on the end side, like a value row. */
  value?: string;
  /**
   * Rows with the same group name close each other, so only one is open at a time. The browser
   * does this for `<details name>`.
   */
  group?: string;
  /** Open when the page loads, e.g. after a link to this setting. */
  defaultOpen?: boolean;
  /** The id of the `<details>`, so a link or script can find it. */
  id?: string;
  className?: string;
  /** What you can change, shown when the row is open. */
  children: ReactNode;
}

/**
 * A settings row that opens in place to show what you can change (#239): same look as a value
 * row, but the chevron points down and the editor appears under the row instead of on its own
 * page. It works the same on phones and wide screens, and needs no script to open or close.
 */
export function SettingsDisclosure({
  label,
  hint,
  value,
  group,
  defaultOpen = false,
  id,
  className,
  children,
}: SettingsDisclosureProps) {
  return (
    <details
      id={id}
      name={group}
      open={defaultOpen}
      className={[styles.disclosure, className].filter(Boolean).join(' ')}
    >
      <summary className={styles.summary}>
        <span className={styles.text}>
          <span className={styles.label}>{label}</span>
          {hint && <span className={styles.hint}>{hint}</span>}
        </span>
        {value && (
          <span className={styles.value} dir="auto">
            {value}
          </span>
        )}
        <Icon name="chevron-down" className={styles.chevron} />
      </summary>
      <div className={styles.panel}>{children}</div>
    </details>
  );
}
