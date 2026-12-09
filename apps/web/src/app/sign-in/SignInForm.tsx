'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { failureMessages, requestEmailCode, signInWithGoogle } from '../../lib/auth/client.ts';
import styles from './auth.module.css';
import { rememberEmail } from './pending-email.ts';

import type { SubmitEvent } from 'react';

interface SignInFormProps {
  readonly googleEnabled: boolean;
}

export function SignInForm({ googleEnabled }: SignInFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onEmail = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('email');
    const email = typeof value === 'string' ? value.trim() : '';
    setBusy(true);
    setError(null);
    const result = await requestEmailCode(email);
    setBusy(false);
    if (!result.ok) {
      setError(failureMessages[result.reason]);
      return;
    }
    rememberEmail(email);
    router.push('/sign-in/code');
  };

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    const result = await signInWithGoogle('/');
    // On success the browser is already leaving for Google.
    if (!result.ok) {
      setBusy(false);
      setError(failureMessages[result.reason]);
    }
  };

  return (
    <>
      {googleEnabled && (
        <>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => void onGoogle()}
            disabled={busy}
          >
            Continue with Google
          </button>
          <p className={styles.divider}>or</p>
        </>
      )}
      <form className={styles.form} onSubmit={(event) => void onEmail(event)}>
        <label className={styles.label} htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          className={styles.input}
        />
        <button type="submit" className={styles.primary} disabled={busy}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
    </>
  );
}
