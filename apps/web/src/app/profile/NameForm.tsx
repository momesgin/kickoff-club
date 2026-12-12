'use client';

import { Button, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import { maxNameLength } from '../../lib/auth/session.ts';
import { saveName } from './actions.ts';
import styles from './profile.module.css';
import { useRowForm } from './useRowForm.ts';

/** The display name, inside its settings row. The row above already says what it is. */
export function NameForm({ current }: { readonly current: string }) {
  const [state, action, pending] = useActionState(saveName, null);
  const { formRef, close } = useRowForm(state);
  return (
    <form ref={formRef} action={action} className={styles.rowForm}>
      <TextField
        label="Display name"
        hideLabel
        name="name"
        defaultValue={current}
        required
        maxLength={maxNameLength}
        // The player's own first name: browsers offer it from the contact card. Not `name`, which
        // would put a full name on a table other players see (#159).
        autoComplete="given-name"
        dir="auto"
        hint={`Up to ${String(maxNameLength)} characters.`}
        error={state !== null && 'error' in state ? state.error : undefined}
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
