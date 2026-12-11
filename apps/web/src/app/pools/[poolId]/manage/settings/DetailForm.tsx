'use client';

import { Button, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import styles from '../manage.module.css';

import type { DetailState } from './actions.ts';

/** One text setting with Save: the pool name or the prize note. */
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
  return (
    <form action={formAction} className={styles.form}>
      <TextField
        label={label}
        name={name}
        defaultValue={current}
        required={required}
        maxLength={maxLength}
        // Pool details, not personal data: the browser has nothing useful to offer (#159).
        autoComplete="off"
        dir="auto"
        hint={hint}
        error={state?.error}
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
    </form>
  );
}
