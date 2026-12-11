'use client';

import { Button, Notice, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import { sendInvitesAction } from './actions.ts';
import styles from './invite.module.css';

/** "Invite by email": paste one or more addresses and send. */
export function EmailInviteForm({ poolId }: { readonly poolId: string }) {
  const [state, action, pending] = useActionState(sendInvitesAction.bind(null, poolId), null);

  return (
    <form action={action} className={styles.emailForm}>
      <TextField
        // A fresh field after each answer: the sent addresses don't linger in it.
        key={state?.ok ? state.at : 'field'}
        label="Email addresses"
        name="emails"
        type="text"
        inputMode="email"
        // Other people's addresses, several in one field: autofill would offer the admin's own
        // email (#159).
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
        placeholder="name@example.com"
        hint="They join straight away, without waiting for approval. You can paste several at once."
        error={state && !state.ok ? state.message : undefined}
      />
      {state?.ok && (
        <Notice kind="info" icon="check" live>
          {state.message}
        </Notice>
      )}
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Send invites
      </Button>
    </form>
  );
}
