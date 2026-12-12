'use client';

import { useId } from 'react';

import a11y from '../shared/a11y.module.css';
import field from '../shared/field.module.css';
import { useFocusOnMount } from '../shared/focus-on-mount.ts';
import styles from './TextField.module.css';

import type { ComponentPropsWithRef, ReactNode } from 'react';

export interface TextFieldProps extends Omit<ComponentPropsWithRef<'input'>, 'id'> {
  /** Visible above the input unless `hideLabel`. Say what goes in, e.g. "Pool name". */
  label: ReactNode;
  /**
   * Keeps the label for screen readers only. Use it when the same words already show just above,
   * e.g. a settings row that opens in place to show this field.
   */
  hideLabel?: boolean;
  /** Help under the input, e.g. "Up to 40 characters". Stays visible while typing. */
  hint?: ReactNode;
  /** Replaces nothing: shown under the hint, announced, and turns the border red. */
  error?: ReactNode;
  id?: string;
  /**
   * Puts the cursor in the field when it appears. Use it when the player just asked to type
   * here: a button that opens the field, a sheet step, or a page that holds only this field.
   */
  focusOnMount?: boolean;
}

/** A labelled text input with hint and error (Penpot `form / text-input` in a field). */
export function TextField({
  label,
  hideLabel = false,
  hint,
  error,
  id,
  focusOnMount,
  className,
  ...input
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  useFocusOnMount(inputId, focusOnMount);
  const hintId = hint === undefined || hint === null ? undefined : `${inputId}-hint`;
  const errorId = error === undefined || error === null ? undefined : `${inputId}-error`;
  const describedBy = [input['aria-describedby'], hintId, errorId].filter(Boolean).join(' ');

  return (
    <div className={[field.field, className].filter(Boolean).join(' ')}>
      <label className={hideLabel ? a11y.visuallyHidden : field.label} htmlFor={inputId}>
        {label}
      </label>
      <input
        {...input}
        id={inputId}
        className={styles.input}
        aria-invalid={errorId === undefined ? input['aria-invalid'] : true}
        aria-describedby={describedBy || undefined}
      />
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
