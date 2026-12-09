import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import styles from './auth.module.css';
import { BackLink } from './BackLink.tsx';
import { SignInForm } from './SignInForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect('/');

  return (
    <main className={styles.main}>
      <BackLink href="/" />
      <div className={styles.intro}>
        <h1 className={styles.title}>What&apos;s your email?</h1>
        <p className={styles.text}>
          We&apos;ll send you a 6-digit code. New here? This creates your account.
        </p>
      </div>
      <SignInForm />
    </main>
  );
}
