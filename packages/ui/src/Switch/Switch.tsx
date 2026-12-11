import a11y from '../shared/a11y.module.css';
import motion from '../shared/motion.module.css';
import styles from './Switch.module.css';

import type { ComponentPropsWithRef, ReactNode } from 'react';

export interface SwitchProps extends Omit<ComponentPropsWithRef<'input'>, 'type' | 'role'> {
  /** What the switch turns on, e.g. "Weekly reminder email". */
  label: ReactNode;
  /** Keep the label for screen readers only, when the row around it already shows the text. */
  hideLabel?: boolean;
  /**
   * A line under the label, e.g. "A copy of your sealed picks each time you submit". It sits
   * inside the label, so tapping it toggles the switch too. The switch moves to the far end.
   */
  description?: ReactNode;
}

/**
 * An on/off setting that applies immediately (Penpot `form / switch`). Use a checkbox instead
 * when the choice only takes effect after pressing Save.
 */
export function Switch({
  label,
  hideLabel = false,
  description,
  className,
  ...input
}: SwitchProps) {
  const classes = [styles.row, description !== undefined && styles.described, className]
    .filter(Boolean)
    .join(' ');

  return (
    <label className={classes}>
      {description === undefined ? (
        <span className={hideLabel ? a11y.visuallyHidden : styles.label}>{label}</span>
      ) : (
        <span className={styles.text}>
          <span className={styles.labelLine}>{label}</span>
          <span className={styles.description}>{description}</span>
        </span>
      )}
      <input
        {...input}
        className={[styles.switch, motion.settle].join(' ')}
        type="checkbox"
        role="switch"
      />
    </label>
  );
}
