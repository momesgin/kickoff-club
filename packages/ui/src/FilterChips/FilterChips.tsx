'use client';

import { useId } from 'react';

import a11y from '../shared/a11y.module.css';
import styles from './FilterChips.module.css';

export interface FilterChip<Value extends string> {
  value: Value;
  label: string;
}

export interface FilterChipsProps<Value extends string> {
  /** What the chips filter, read by screen readers (e.g. "Show leagues"). */
  legend: string;
  options: readonly FilterChip<Value>[];
  /** Controlled value. Use `defaultValue` instead to let the chips keep their own state. */
  value?: Value;
  defaultValue?: Value;
  onChange?: (value: Value) => void;
  /** Form field name. Generated when left out. */
  name?: string;
  className?: string;
}

/**
 * Pick one filter for a list, as a row of small rounded chips that keep their own width (#530).
 * Real radio buttons underneath, so arrow keys, forms and screen readers work without extra code.
 */
export function FilterChips<Value extends string>({
  legend,
  options,
  value,
  defaultValue,
  onChange,
  name,
  className,
}: FilterChipsProps<Value>) {
  const generatedNameId = useId();

  return (
    <fieldset className={[styles.group, className].filter(Boolean).join(' ')}>
      <legend className={a11y.visuallyHidden}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.chip}>
          <input
            className={a11y.visuallyHidden}
            type="radio"
            name={name ?? generatedNameId}
            value={option.value}
            {...(value === undefined
              ? { defaultChecked: option.value === defaultValue }
              : { checked: option.value === value })}
            onChange={() => onChange?.(option.value)}
          />
          <span className={styles.text}>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
