'use client';

import { Button, TextField } from '@kickoff/ui';

import styles from './auth.module.css';
import { useSendEmailCode } from './use-send-email-code.ts';

import type { SubmitEvent } from 'react';

/** The email step (Penpot `phone / sign-in-email`): asks for an address and sends a code. */
export function SignInForm() {
  const { busy, error, send } = useSendEmailCode();

  const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('email');
    await send(typeof value === 'string' ? value.trim() : '');
  };

  return (
    <form className={styles.form} onSubmit={(event) => void onSubmit(event)}>
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        maxLength={254}
        focusOnMount
        error={error ?? undefined}
      />
      <Button type="submit" kind="secondary" fullWidth loading={busy}>
        Send my code
      </Button>
    </form>
  );
}
