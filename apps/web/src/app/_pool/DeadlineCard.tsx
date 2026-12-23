'use client';

import { formatCountdown } from '@kickoff/core';
import { useEffect, useState } from 'react';

import styles from './deadline-card.module.css';

export interface DeadlineCardProps {
  /** The small line on top, e.g. "Matchweek 17 · picks lock Sat 26 Dec, 12:30". */
  readonly meta: string;
  /** ISO time when picks lock: the counter counts down to it. */
  readonly deadline: string;
  /** ISO time the page was made on the server, so the first count matches before it ticks. */
  readonly renderedAt: string;
  /** An optional last line, e.g. "8 of 10 players are in" on Manage › Matchweek. */
  readonly line?: string;
  /** Names the card for screen readers, e.g. "Matchweek 17". */
  readonly label: string;
  readonly className?: string;
}

/**
 * How long until picks lock, shown big and ticking every second (#575): "1d 16h 05m 09s left".
 * On My picks and Manage › Matchweek.
 */
export function DeadlineCard({
  meta,
  deadline,
  renderedAt,
  line,
  label,
  className,
}: DeadlineCardProps) {
  const [now, setNow] = useState(() => new Date(renderedAt));

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <section className={[styles.card, className].filter(Boolean).join(' ')} aria-label={label}>
      <p className={styles.meta}>{meta}</p>
      {/* Screen readers read the count when they reach it; it is not a live region, so it doesn't
          speak every second. */}
      <p className={styles.value}>{`${formatCountdown(new Date(deadline), now)} left`}</p>
      {line !== undefined && <p className={styles.line}>{line}</p>}
    </section>
  );
}
