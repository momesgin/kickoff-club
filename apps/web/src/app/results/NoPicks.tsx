import { AppLink } from '../../lib/nav.tsx';
import { picksHref } from '../../lib/pools/current.ts';
import styles from './results.module.css';

import type { NoPicksNote } from '../../lib/results/view.ts';

/** The box on top of Results for a round the player has no picks in (#593). */
export function NoPicks({ note }: { note: NoPicksNote }) {
  return (
    <section className={styles.noPicks} aria-label="Your picks">
      <p className={styles.noPicksText}>{note.text}</p>
      {note.canPick && (
        <AppLink href={picksHref} className={styles.noPicksLink}>
          Go to My picks
        </AppLink>
      )}
    </section>
  );
}
