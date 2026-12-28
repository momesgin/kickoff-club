'use client';

import { useId, useState } from 'react';

import field from '../shared/field.module.css';
import { useFocusOnMount } from '../shared/focus-on-mount.ts';
import styles from './CodeInput.module.css';

import type { ChangeEvent, ClipboardEvent, ComponentPropsWithRef, ReactNode } from 'react';

/** Keeps the digits only, so "123 456" and "123-456" paste as "123456". */
export function digitsOnly(text: string, length: number): string {
  return text.replace(/\D/gu, '').slice(0, length);
}

/** The code in a pasted text: a number of exactly that length if there is one, else its digits. */
function pastedCode(text: string, length: number): string {
  const whole = text.match(/\d+/gu)?.find((digits) => digits.length === length);
  return whole ?? digitsOnly(text, length);
}

/** How many digits one edit put in. A key adds one; a paste or the phone's autofill adds more. */
function digitsAdded(before: string, text: string): number {
  const after = text.replace(/\D/gu, '');
  let start = 0;
  while (start < before.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < before.length - start && before.at(-1 - end) === after.at(-1 - end)) end += 1;
  return after.length - start - end;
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
  /** Called when the whole code comes in at once: pasted, or filled in by the phone. */
  onFill?: (value: string) => void;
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
  onFill,
  onPaste,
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

  const update = (next: string) => {
    setOwnValue(next);
    onValueChange?.(next);
    if (next.length === length && current.length !== length) onComplete?.(next);
  };

  // Some phone keyboards put in a copied code without a paste event, so this looks at the size of
  // the edit too.
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = digitsOnly(event.target.value, length);
    const filled = next.length === length && digitsAdded(current, event.target.value) > 1;
    update(next);
    if (filled) onFill?.(next);
  };

  // A whole code replaces what is in the boxes, wherever the cursor is. Stopping the browser's own
  // paste means no change event follows, so onFill is called once.
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(event);
    if (event.defaultPrevented || input.readOnly) return;
    const next = pastedCode(event.clipboardData.getData('text'), length);
    if (next.length !== length) return;
    event.preventDefault();
    update(next);
    onFill?.(next);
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
          onPaste={handlePaste}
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
