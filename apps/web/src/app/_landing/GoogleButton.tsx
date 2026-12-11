'use client';

import { Button } from '@kickoff/ui';
import { useState } from 'react';

import { failureMessages, signInWithGoogle } from '../../lib/auth/client.ts';
import styles from './Landing.module.css';

/** "Continue with Google": leaves for Google and comes back signed in. */
export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    setBusy(true);
    setError(null);
    const result = await signInWithGoogle('/');
    // On success the browser is already on its way to Google.
    if (!result.ok) {
      setBusy(false);
      setError(failureMessages[result.reason]);
    }
  };

  return (
    <>
      <Button
        kind="primary"
        fullWidth
        iconStart="google"
        loading={busy}
        onClick={() => void onClick()}
      >
        Continue with Google
      </Button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
