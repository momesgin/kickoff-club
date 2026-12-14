'use client';

import { Button, Notice } from '@kickoff/ui';
import { useState } from 'react';

import { answerAppRequest, failureMessages } from '../../lib/auth/client.ts';
import styles from '../sign-in/auth.module.css';

/** Allow or Don't allow (#48). On success the auth library sends the browser back to the app. */
export function ConnectForm() {
  const [busy, setBusy] = useState<'allow' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (accept: boolean) => {
    setBusy(accept ? 'allow' : 'deny');
    setError(null);
    const result = await answerAppRequest(accept);
    if (!result.ok) {
      setBusy(null);
      setError(failureMessages[result.reason]);
    }
  };

  return (
    <div className={styles.form}>
      {error && (
        <Notice kind="warning" icon="info" live>
          {error}
        </Notice>
      )}
      <Button
        kind="secondary"
        fullWidth
        loading={busy === 'allow'}
        disabled={busy !== null}
        onClick={() => void answer(true)}
      >
        Allow
      </Button>
      <Button
        kind="outline"
        fullWidth
        loading={busy === 'deny'}
        disabled={busy !== null}
        onClick={() => void answer(false)}
      >
        Don&apos;t allow
      </Button>
    </div>
  );
}
