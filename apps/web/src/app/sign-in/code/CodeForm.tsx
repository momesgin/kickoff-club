'use client';

import { Button, buttonClassName, CodeInput } from '@kickoff/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { failureMessages, verifyEmailCode } from '../../../lib/auth/client.ts';
import { isInstalled } from '../../../lib/pwa/installed.ts';
import styles from '../auth.module.css';
import { forgetEmail, readLinkFragment, recallEmail, rememberEmail } from '../pending-email.ts';

import type { AuthResult } from '../../../lib/auth/client.ts';
import type { Route } from 'next';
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
  // In the installed app, the email's link opens the browser and signs in there, not here (#53).
  const [installed] = useState(() => isInstalled());
  const [code, setCode] = useState(start.code ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A code works once. Some phones send the form themselves after filling in the code, so this
  // stops a second request before the button shows as busy.
  const sendingRef = useRef(false);

  const onResult = (result: AuthResult) => {
    if (!result.ok) {
      sendingRef.current = false;
      setBusy(false);
      setError(failureMessages[result.reason]);
      return;
    }
    forgetEmail();
    // Signing in for an AI app (#48): the library is already taking the browser on.
    if (result.leaving) return;
    router.replace('/');
    router.refresh();
  };

  // Once, after the first render: take the code out of the address bar and history, and keep
  // the email for this tab. A link never signs in by itself: anyone can send a link with their
  // own email and code, which would quietly sign you in to their account (login CSRF). The link
  // fills in the form and you tap Sign in after seeing which email it is for.
  const onLoad = useEffectEvent(() => {
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (start.email) rememberEmail(start.email);
  });

  useEffect(() => {
    onLoad();
  }, []);

  const { email } = start;
  if (!email) {
    return (
      <>
        <p className={styles.text}>Start again from sign in to get a code.</p>
        <Link href="/sign-in" className={buttonClassName({ kind: 'secondary', fullWidth: true })}>
          Sign in
        </Link>
      </>
    );
  }

  const signIn = (withCode: string) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setError(null);
    void verifyEmailCode(email, withCode).then(onResult);
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    signIn(code);
  };

  return (
    <>
      <p className={styles.text}>
        {start.code
          ? `Signing in as ${email}. The code from your email is filled in.`
          : installed
            ? `We sent a 6-digit code to ${email}. It works for 5 minutes. Type it here to sign in to the app.`
            : `We sent a 6-digit code to ${email}. It works for 5 minutes. You can also tap the link in that email.`}
      </p>
      <form className={styles.form} onSubmit={onSubmit}>
        <CodeInput
          label="6-digit code"
          name="code"
          value={code}
          onValueChange={setCode}
          onFill={signIn}
          error={error ?? undefined}
          required
          focusOnMount
        />
        <Button
          type="submit"
          kind="secondary"
          fullWidth
          loading={busy}
          disabled={code.length !== 6}
        >
          Sign in
        </Button>
        <Link
          href={`/sign-in${window.location.search}` as Route}
          className={buttonClassName({ kind: 'outline', fullWidth: true })}
        >
          Use a different email
        </Link>
      </form>
      <p className={styles.footnote}>
        Nothing yet? Check your spam folder, or go back and ask for a new code.
      </p>
    </>
  );
}
