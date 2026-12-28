'use client';

import { useId } from 'react';

import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import styles from './ChoiceCards.module.css';

import type { ReactNode } from 'react';

export interface ChoiceOption<Value extends string> {
  value: Value;
  label: string;
  /** A line under the label, e.g. "Two choices per match. A draw counts for the away team." */
  description?: string;
  /** A 40px tile before the label: short text like "PL" on a dark tile, or a picture that fills it. */
  tile?: ReactNode;
  disabled?: boolean;
  /** More to set for this option, inside its card while it is the chosen one. */
  children?: ReactNode;
}

export interface ChoiceCardsProps<Value extends string> {
  /** What is being chosen. Shown as the group's heading unless `showLegend` is false. */
  legend: string;
  showLegend?: boolean;
  options: readonly ChoiceOption<Value>[];
  value: Value | undefined;
  onChange: (value: Value) => void;
  /** Form field name. Generated when left out. */
  name?: string;
  className?: string;
}

/**
 * Pick one of a few options that each need a sentence, as cards with a check on the chosen one
 * (the competition and pick style steps of Create a pool). Real radio buttons underneath, so
 * arrow keys, forms and screen readers work without extra code.
 */
export function ChoiceCards<Value extends string>({
  legend,
  showLegend = true,
  options,
  value,
  onChange,
  name,
  className,
}: ChoiceCardsProps<Value>) {
  const generatedNameId = useId();

  return (
    <fieldset className={[styles.group, className].filter(Boolean).join(' ')}>
      <legend className={showLegend ? styles.legend : a11y.visuallyHidden}>{legend}</legend>
      {options.map((option) => (
        <div key={option.value} className={styles.card}>
          <label className={styles.option}>
            <input
              className={a11y.visuallyHidden}
              type="radio"
              name={name ?? generatedNameId}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => {
                onChange(option.value);
              }}
            />
            {option.tile !== undefined && (
              <span className={styles.tile} aria-hidden="true">
                {option.tile}
              </span>
            )}
            <span className={styles.text}>
              <span className={styles.label} dir="auto">
                {option.label}
              </span>
              {option.description !== undefined && (
                <span className={styles.description}>{option.description}</span>
              )}
            </span>
            <Icon name="check" className={styles.check} />
          </label>
          {option.value === value && option.children !== undefined && (
            <div className={styles.extra}>{option.children}</div>
          )}
        </div>
      ))}
    </fieldset>
  );
}
