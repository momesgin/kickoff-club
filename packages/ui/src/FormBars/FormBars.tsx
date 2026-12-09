import a11y from '../shared/a11y.module.css';
import styles from './FormBars.module.css';

import type { CSSProperties } from 'react';

export interface FormBarsProps {
  /** Points per matchweek, oldest first. `null` is a week the player didn't pick. */
  points: readonly (number | null)[];
  /** The most points a week can give (one per match). Sets the full bar height. */
  max?: number;
  /** Weeks at or above this show in the strong colour. Defaults to 80% of `max`. */
  strongFrom?: number;
  /** Read before the values, e.g. "Last 5". Leave out when a column header already says it. */
  label?: string;
  className?: string;
}

/**
 * A player's recent weeks as small bars (Penpot `table / form-bar`): strong for a good week, muted
 * otherwise, dashed outline for a missed one. Screen readers hear the numbers instead.
 */
export function FormBars({ points, max = 10, strongFrom, label, className }: FormBarsProps) {
  const strong = strongFrom ?? Math.ceil(max * 0.8);
  const spoken = points.map((week) => (week === null ? 'missed' : String(week))).join(', ');

  return (
    <span className={[styles.form, className].filter(Boolean).join(' ')}>
      <span className={styles.bars} aria-hidden="true">
        {points.map((week, index) => {
          // Weeks have no id of their own; their position is their identity (oldest first).
          const key = `week-${String(index)}`;
          if (week === null)
            return <span key={key} className={[styles.bar, styles.empty].join(' ')} />;
          const fill = Math.min(Math.max(week / max, 0), 1);
          return (
            <span
              key={key}
              className={[styles.bar, week >= strong ? styles.strong : styles.muted].join(' ')}
              style={{ '--fill': fill } as CSSProperties}
            />
          );
        })}
      </span>
      <span className={a11y.visuallyHidden}>
        {label === undefined ? spoken : `${label}: ${spoken}`}
      </span>
    </span>
  );
}
