'use client';

import { useId } from 'react';

import styles from './Stepper.module.css';

export interface StepperProps {
  /** What the number counts, shown above it, e.g. the team name for a score. */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Button names for screen readers. They default to "Decrease" / "Increase" plus the label. */
  decreaseLabel?: string;
  increaseLabel?: string;
  disabled?: boolean;
  /**
   * `stacked` (default) puts the label above the number, as for a score. `row` puts the label
   * on the left and the buttons on the right, for a setting in a form.
   */
  layout?: 'stacked' | 'row';
  className?: string;
}

/** A small number with − and + buttons, used for scores (Penpot `form / stepper`). */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
  decreaseLabel = `Decrease ${label}`,
  increaseLabel = `Increase ${label}`,
  disabled = false,
  layout = 'stacked',
  className,
}: StepperProps) {
  const labelId = useId();
  const set = (next: number) => {
    onChange(Math.min(max, Math.max(min, next)));
  };

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className={[styles.stepper, layout === 'row' && styles.row, className]
        .filter(Boolean)
        .join(' ')}
    >
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.step}
          aria-label={decreaseLabel}
          disabled={disabled || value <= min}
          onClick={() => {
            set(value - 1);
          }}
        >
          −
        </button>
        {/* Announced politely after each press, so screen reader users hear the new number. */}
        <output className={styles.value} aria-live="polite" aria-labelledby={labelId}>
          {value}
        </output>
        <button
          type="button"
          className={styles.step}
          aria-label={increaseLabel}
          disabled={disabled || value >= max}
          onClick={() => {
            set(value + 1);
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}
