'use client';

import { Button, TextField } from '@kickoff/ui';
import { useActionState, useEffect, useRef } from 'react';

import styles from '../../manage.module.css';

import type { DetailState } from './actions.ts';

/**
 * One text setting with Save and Cancel: the pool name or the prize note. It sits inside a
 * settings row that opens in place (#239), so the label is for screen readers only: the row just
 * above already says it. Opening the row puts the cursor in the field, and Save (once stored) or
 * Cancel closes the row again.
 */
export function DetailForm({
  action,
  label,
  name,
  current,
  maxLength,
  hint,
  required = false,
}: {
  readonly action: (previous: DetailState, form: FormData) => Promise<DetailState>;
  readonly label: string;
  readonly name: string;
  readonly current: string;
  readonly maxLength: number;
  readonly hint: string;
  readonly required?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const error = state !== null && 'error' in state ? state.error : undefined;

  // Opening the row puts the cursor in the field.
  useEffect(() => {
    const details = formRef.current?.closest('details');
    if (!details) return;
    const onToggle = () => {
      if (details.open) formRef.current?.querySelector('input')?.focus();
    };
    details.addEventListener('toggle', onToggle);
    return () => {
      details.removeEventListener('toggle', onToggle);
    };
  }, []);

  // Once saved, the row closes and shows the new value.
  useEffect(() => {
    if (state !== null && 'saved' in state) close();
  }, [state]);

  function close() {
    const details = formRef.current?.closest('details');
    if (details) details.open = false;
  }

  return (
    <form ref={formRef} action={formAction} className={styles.form}>
      <TextField
        label={label}
        hideLabel
        name={name}
        defaultValue={current}
        required={required}
        maxLength={maxLength}
        autoComplete="off"
        dir="auto"
        hint={hint}
        error={error}
      />
      <div className={styles.formActions}>
        <Button
          type="button"
          kind="outline"
          fullWidth
          disabled={pending}
          onClick={() => {
            formRef.current?.reset();
            close();
          }}
        >
          Cancel
        </Button>
        <Button type="submit" kind="secondary" fullWidth loading={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}
