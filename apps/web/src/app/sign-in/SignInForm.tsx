'use client';

import { Button, TextField } from '@kickoff/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { failureMessages, requestEmailCode } from '../../lib/auth/client.ts';
import styles from './auth.module.css';
import { rememberEmail } from './pending-email.ts';

import type { SubmitEvent } from 'react';

/** The email step (Penpot `phone / sign-in-email`): asks for an address and sends a code. */
export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('email');
    const email = typeof value === 'string' ? value.trim() : '';
    setBusy(true);
    setError(null);
    const result = await requestEmailCode(email);
    if (!result.ok) {
      setBusy(false);
      setError(failureMessages[result.reason]);
      return;
    }
    rememberEmail(email);
    router.push('/sign-in/code');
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
        error={error ?? undefined}
      />
      <Button type="submit" kind="secondary" fullWidth loading={busy}>
        Send my code
      </Button>
    </form>
  );
}
