import a11y from '../shared/a11y.module.css';
import styles from './Switch.module.css';

import type { ComponentPropsWithRef, ReactNode } from 'react';

export interface SwitchProps extends Omit<ComponentPropsWithRef<'input'>, 'type' | 'role'> {
  /** What the switch turns on, e.g. "Weekly reminder email". */
  label: ReactNode;
  /** Keep the label for screen readers only, when the row around it already shows the text. */
  hideLabel?: boolean;
}

/**
 * An on/off setting that applies immediately (Penpot `form / switch`). Use a checkbox instead
 * when the choice only takes effect after pressing Save.
 */
export function Switch({ label, hideLabel = false, className, ...input }: SwitchProps) {
  return (
    <label className={[styles.row, className].filter(Boolean).join(' ')}>
      <span className={hideLabel ? a11y.visuallyHidden : styles.label}>{label}</span>
      <input {...input} className={styles.switch} type="checkbox" role="switch" />
    </label>
  );
}
