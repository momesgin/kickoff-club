'use client';

import { Button, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import { maxNameLength } from '../../../lib/auth/session.ts';
import { saveName } from '../actions.ts';
import styles from '../profile.module.css';

export function NameForm({ current }: { readonly current: string }) {
  const [state, action, pending] = useActionState(saveName, null);
  return (
    <form action={action} className={styles.form}>
      <TextField
        label="Display name"
        name="name"
        defaultValue={current}
        required
        maxLength={maxNameLength}
        autoComplete="nickname"
        dir="auto"
        hint={`Shown on the table and in group messages. Up to ${String(maxNameLength)} characters.`}
        error={state?.error}
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
    </form>
  );
}
