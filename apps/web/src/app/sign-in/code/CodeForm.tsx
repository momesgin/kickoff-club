'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';

import { failureMessages, verifyEmailCode } from '../../../lib/auth/client.ts';
import styles from '../auth.module.css';
import { forgetEmail, readLinkFragment, recallEmail, rememberEmail } from '../pending-email.ts';

import type { AuthResult } from '../../../lib/auth/client.ts';
import type { SubmitEvent } from 'react';

/** Where the email address and (from the email's link) the code come from. Browser only. */
const readStart = () => {
  const fromLink = readLinkFragment(window.location.hash);
  return { email: fromLink.email ?? recallEmail(), code: fromLink.code };
};

/** Rendered in the browser only (see page.tsx), so it can read the tab's storage on first render. */
export function CodeForm() {
  const router = useRouter();
  const [start] = useState(readStart);
  const [code, setCode] = useState(start.code ?? '');
  const [error, setError] = useState<string | null>(null);
  // Busy from the start when the link carried a code: it is checked straight away.
  const [busy, setBusy] = useState(Boolean(start.email && start.code));

  const onResult = (result: AuthResult) => {
    if (!result.ok) {
      setBusy(false);
      setError(failureMessages[result.reason]);
      return;
    }
    forgetEmail();
    router.replace('/');
    router.refresh();
  };

  // State only changes in the callback, once the check returns, so this can also run on load.
  const verify = (email: string, value: string) => verifyEmailCode(email, value).then(onResult);

  // Once, after the first render: take the code out of the address bar and history, keep the
  // email for this tab, and if the link carried a code, sign straight in.
  const onLoad = useEffectEvent(() => {
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    if (start.email) rememberEmail(start.email);
    if (start.email && start.code) void verify(start.email, start.code);
  });

  useEffect(() => {
    onLoad();
  }, []);

  const { email } = start;
  if (!email) {
    return (
      <p>
        Start again from{' '}
        <Link href="/sign-in" className={styles.link}>
          sign in
        </Link>{' '}
        to get a code.
      </p>
    );
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    void verify(email, code);
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <p className={styles.text}>We sent a 6-digit code to {email}. It works for 5 minutes.</p>
      <label className={styles.label} htmlFor="code">
        Code
      </label>
      <input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        value={code}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, ''));
        }}
        className={[styles.input, styles.code].join(' ')}
      />
      <button type="submit" className={styles.primary} disabled={busy || code.length !== 6}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Link href="/sign-in" className={styles.link}>
        Use a different email or get a new code
      </Link>
    </form>
  );
}
