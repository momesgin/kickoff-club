import styles from '../auth.module.css';
import { ClientCodeForm } from './ClientCodeForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Enter your code' };

export default function CodePage() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Check your email</h1>
      <ClientCodeForm />
    </main>
  );
}
