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
  const [busy, setBusy] = useState(false);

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

  // Once, after the first render: take the code out of the address bar and history, and keep
  // the email for this tab. A link never signs in by itself: anyone can send a link with their
  // own email and code, which would quietly sign you in to their account (login CSRF). The link
  // fills in the form and you tap Sign in after seeing which email it is for.
  const onLoad = useEffectEvent(() => {
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    if (start.email) rememberEmail(start.email);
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
    void verifyEmailCode(email, code).then(onResult);
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <p className={styles.text}>
        {start.code
          ? `Signing in as ${email}. The code from your email is filled in.`
          : `We sent a 6-digit code to ${email}. It works for 5 minutes.`}
      </p>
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
