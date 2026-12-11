'use client';

import { useId } from 'react';

import a11y from '../shared/a11y.module.css';
import motion from '../shared/motion.module.css';
import styles from './SegmentedControl.module.css';

import type { ReactNode } from 'react';

export interface SegmentOption<Value extends string> {
  value: Value;
  label: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<Value extends string> {
  /** What is being chosen, read by screen readers (e.g. "Theme"). */
  legend: string;
  /** Show the legend on screen too. Off by default: the surrounding row usually says it. */
  showLegend?: boolean;
  options: readonly SegmentOption<Value>[];
  /** Controlled value. Use `defaultValue` instead to let the control keep its own state. */
  value?: Value;
  defaultValue?: Value;
  onChange?: (value: Value) => void;
  /** Form field name. Generated when left out. */
  name?: string;
  className?: string;
}

/**
 * Pick one of a few options (Penpot `form / segmented`). It is a group of real radio buttons, so
 * arrow keys, forms and screen readers work without extra code.
 */
export function SegmentedControl<Value extends string>({
  legend,
  showLegend = false,
  options,
  value,
  defaultValue,
  onChange,
  name,
  className,
}: SegmentedControlProps<Value>) {
  const generatedNameId = useId();
  const groupName = name ?? generatedNameId;

  return (
    <fieldset className={[styles.group, motion.settle, className].filter(Boolean).join(' ')}>
      <legend className={showLegend ? undefined : a11y.visuallyHidden}>{legend}</legend>
      <div className={styles.track}>
        {/* The picked box. It slides to the chosen segment, like the team pick. */}
        <span className={styles.thumb} aria-hidden="true" />
        {options.map((option) => (
          <label key={option.value} className={styles.segment}>
            <input
              className={a11y.visuallyHidden}
              type="radio"
              name={groupName}
              value={option.value}
              disabled={option.disabled}
              {...(value === undefined
                ? { defaultChecked: option.value === defaultValue }
                : { checked: option.value === value })}
              onChange={() => onChange?.(option.value)}
            />
            <span className={styles.text}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
