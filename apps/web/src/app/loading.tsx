import styles from './status.module.css';

// Shown while a page's data loads. Screen readers hear "Loading" once; the dots are decoration.
export default function Loading() {
  return (
    <main className={styles.main} aria-busy="true">
      <p className={styles.text} role="status">
        Loading…
      </p>
    </main>
  );
}
