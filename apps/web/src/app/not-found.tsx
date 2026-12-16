import Link from 'next/link';

import styles from './status.module.css';

export default function NotFound() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Page not found</h1>
      <p className={styles.text}>The link may be old, or the league may have been deleted.</p>
      <Link href="/" className={styles.link}>
        Go to Kickoff Club
      </Link>
    </main>
  );
}
