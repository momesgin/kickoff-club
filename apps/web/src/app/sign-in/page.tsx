import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../../lib/auth/server.ts';
import styles from './auth.module.css';
import { SignInForm } from './SignInForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect('/');

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Sign in</h1>
      <p className={styles.text}>New here? Signing in creates your account.</p>
      <SignInForm googleEnabled={isGoogleEnabled()} />
    </main>
  );
}
