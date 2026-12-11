import styles from './status.module.css';

/**
 * Shown while a page's data loads. Every signed-in page opens with the dark top bar, so a bar of
 * the same colour and height stays in place, and moving between pages (for example My picks to
 * Profile) no longer makes the header vanish and come back (#150). Below it, a spinner sits in
 * the middle of the screen (#151). Screen readers hear "Loading" once; the ring is decoration.
 */
export default function Loading() {
  return (
    <div className={styles.loadingPage}>
      <div className={styles.loadingBar} aria-hidden="true" />
      <main className={styles.loading} aria-busy="true">
        <span className={styles.spinner} aria-hidden="true" />
        <p className={styles.text} role="status">
          Loading…
        </p>
      </main>
    </div>
  );
}
