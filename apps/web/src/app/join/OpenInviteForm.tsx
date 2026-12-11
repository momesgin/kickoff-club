'use client';

import { Button, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import { openInviteAction } from './actions.ts';
import styles from './join.module.css';

/** "Invite link or code" and a button to open it. */
export function OpenInviteForm() {
  const [state, action, pending] = useActionState(openInviteAction, null);

  return (
    <form action={action} className={styles.form}>
      <TextField
        label="Invite link or code"
        name="invite"
        required
        // A pasted link or code, different every time (#159).
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="Got a QR code? Scan it with your phone camera instead."
        error={state?.error}
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Open invite
      </Button>
    </form>
  );
}
