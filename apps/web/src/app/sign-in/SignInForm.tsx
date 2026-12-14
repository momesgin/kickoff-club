'use client';

import { Button, TextField } from '@kickoff/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { failureMessages, requestEmailCode } from '../../lib/auth/client.ts';
import styles from './auth.module.css';
import { rememberEmail } from './pending-email.ts';

import type { ButtonKind } from '@kickoff/ui';
import type { Route } from 'next';
import type { SubmitEvent } from 'react';

export interface SignInFormProps {
  /** The landing page opens this form inline on its dark background (#158). */
  readonly className?: string;
  readonly submitKind?: ButtonKind;
}

/** The email step (Penpot `phone / sign-in-email`): asks for an address and sends a code. */
export function SignInForm({ className, submitKind = 'secondary' }: SignInFormProps = {}) {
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
    // Keep an AI app's signed request (#48) for the next step.
    router.push(`/sign-in/code${window.location.search}` as Route);
  };

  return (
    <form
      className={[styles.form, className].filter(Boolean).join(' ')}
      onSubmit={(event) => void onSubmit(event)}
    >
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
      <Button type="submit" kind={submitKind} fullWidth loading={busy}>
        Send my code
      </Button>
    </form>
  );
}
