import styles from './results.module.css';

/** The box on top of Results for a round the player has no picks in (#593). */
export function NoPicks({ text }: { text: string }) {
  return (
    <section className={styles.noPicks} aria-label="Your picks">
      <p className={styles.noPicksText}>{text}</p>
    </section>
  );
}
