'use client';

import { useId, useState } from 'react';

import field from '../shared/field.module.css';
import { useFocusOnMount } from '../shared/focus-on-mount.ts';
import styles from './CodeInput.module.css';

import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from 'react';

/** Keeps the digits only, so "123 456" and "123-456" paste as "123456". */
export function digitsOnly(text: string, length: number): string {
  return text.replace(/\D/gu, '').slice(0, length);
}

// No maxLength: the browser would cut a pasted "123 456" to "123 45" before the space is
// stripped. digitsOnly() limits the length instead.
export interface CodeInputProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'id' | 'value' | 'defaultValue' | 'onChange' | 'maxLength' | 'type'
> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Number of digits. */
  length?: number;
  value?: string;
  defaultValue?: string;
  /** Called with the digits typed so far. */
  onValueChange?: (value: string) => void;
  /** Called once all digits are in, e.g. to submit the form. */
  onComplete?: (value: string) => void;
  id?: string;
  /** Puts the cursor in the boxes when they appear, as on the page that asks for the code. */
  focusOnMount?: boolean;
}

/** The one-time sign-in code, shown as six boxes (Penpot `form / code-input`). */
export function CodeInput({
  label,
  hint,
  error,
  length = 6,
  value,
  defaultValue = '',
  onValueChange,
  onComplete,
  id,
  focusOnMount,
  className,
  ...input
}: CodeInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  useFocusOnMount(inputId, focusOnMount);
  const hintId = hint === undefined || hint === null ? undefined : `${inputId}-hint`;
  const errorId = error === undefined || error === null ? undefined : `${inputId}-error`;

  const [ownValue, setOwnValue] = useState(() => digitsOnly(defaultValue, length));
  const current = value === undefined ? ownValue : digitsOnly(value, length);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = digitsOnly(event.target.value, length);
    setOwnValue(next);
    onValueChange?.(next);
    if (next.length === length && current.length !== length) onComplete?.(next);
  };

  const describedBy = [hintId, errorId].filter(Boolean).join(' ');

  return (
    <div className={[field.field, className].filter(Boolean).join(' ')}>
      <label className={field.label} htmlFor={inputId}>
        {label}
      </label>
      <div className={styles.box} data-invalid={errorId === undefined ? undefined : true}>
        <input
          {...input}
          id={inputId}
          className={styles.input}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern={`\\d{${String(length)}}`}
          value={current}
          onChange={handleChange}
          aria-invalid={errorId === undefined ? undefined : true}
          aria-describedby={describedBy || undefined}
        />
        <div className={styles.cells} aria-hidden="true">
          {Array.from({ length }, (_, position) => position).map((position) => (
            <span
              key={position}
              className={[
                styles.cell,
                position === Math.min(current.length, length - 1) && styles.active,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {current[position]}
            </span>
          ))}
        </div>
      </div>
      {hintId !== undefined && (
        <p id={hintId} className={field.hint}>
          {hint}
        </p>
      )}
      {errorId !== undefined && (
        <p id={errorId} className={field.error}>
          {error}
        </p>
      )}
    </div>
  );
}
