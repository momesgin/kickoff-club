'use client';

import styles from './status.module.css';

interface ErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

// Shown when a page throws. The message stays generic: error details can hold private data and
// are only logged on the server (`digest` links the two).
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Something went wrong</h1>
      <p className={styles.text}>
        Please try again. If it keeps happening, share this code with your league admin:{' '}
        <code>{error.digest ?? 'unknown'}</code>
      </p>
      <button type="button" onClick={reset} className={styles.button}>
        Try again
      </button>
    </main>
  );
}
