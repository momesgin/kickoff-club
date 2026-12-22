import styles from './deadline-card.module.css';

export interface DeadlineCardProps {
  /** The small line on top, e.g. "Matchweek 17 · picks lock Sat 26 Dec, 12:30". */
  readonly meta: string;
  /** The time left, big, e.g. "1d 16h left". */
  readonly timeLeft: string;
  /** An optional last line, e.g. "8 of 10 players are in" on Manage › Matchweek. */
  readonly line?: string;
  /** Names the card for screen readers, e.g. "Matchweek 17". */
  readonly label: string;
  readonly className?: string;
}

/** How long until picks lock, shown big (#575). On My picks and Manage › Matchweek. */
export function DeadlineCard({ meta, timeLeft, line, label, className }: DeadlineCardProps) {
  return (
    <section className={[styles.card, className].filter(Boolean).join(' ')} aria-label={label}>
      <p className={styles.meta}>{meta}</p>
      <p className={styles.value}>{timeLeft}</p>
      {line !== undefined && <p className={styles.line}>{line}</p>}
    </section>
  );
}
