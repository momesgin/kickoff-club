'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { failureMessages, requestEmailCode } from '../../lib/auth/client.ts';
import { rememberEmail } from './pending-email.ts';

import type { Route } from 'next';

/**
 * Sends a sign-in code to an email address and moves on to the code step. Shared by the sign-in
 * page's form and the landing page's email field.
 */
export function useSendEmailCode() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (email: string) => {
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

  return { busy, error, send };
}
