import styles from '../auth.module.css';
import { BackLink } from '../BackLink.tsx';
import { ClientCodeForm } from './ClientCodeForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Enter your code' };

export default function CodePage() {
  return (
    <main className={styles.main}>
      <BackLink href="/sign-in" />
      <div className={styles.intro}>
        <h1 className={styles.title}>Check your email</h1>
        <ClientCodeForm />
      </div>
    </main>
  );
}
