import { buttonClassName, Icon } from '@kickoff/ui';
import Link from 'next/link';

import styles from './season-over.module.css';

import type { SeasonOverView } from '../../lib/season-end/view.ts';
import type { Route } from 'next';

/**
 * My picks once the season is over (#411): who won, how the player did, and the final table. A
 * player in more than one league that season gets a link to their leagues instead (#446).
 */
export function SeasonOver({
  view,
  href,
  linkLabel = 'See the final table',
}: {
  readonly view: SeasonOverView;
  readonly href: Route;
  readonly linkLabel?: string;
}) {
  return (
    <div className={styles.seasonOver}>
      <section className={styles.card} aria-labelledby="season-over-title">
        <Icon name="trophy" className={styles.trophy} />
        <h2 id="season-over-title" className={styles.title}>
          The season is over
        </h2>
        {view.winner && (
          <p className={styles.winner} dir="auto">
            {view.winner}
          </p>
        )}
        {view.mine && (
          <dl className={styles.stats}>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>Your place</dt>
              <dd className={styles.statValue}>{view.mine.place}</dd>
            </div>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>Your points</dt>
              <dd className={styles.statValue}>{view.mine.points}</dd>
            </div>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>Right picks</dt>
              <dd className={styles.statValue}>{view.mine.correct}</dd>
            </div>
            {view.mine.exact !== null && (
              <div className={styles.stat}>
                <dt className={styles.statLabel}>Exact scores</dt>
                <dd className={styles.statValue}>{view.mine.exact}</dd>
              </div>
            )}
          </dl>
        )}
      </section>
      <Link href={href} className={buttonClassName({ kind: 'primary', fullWidth: true })}>
        {linkLabel}
      </Link>
      <section className={styles.note} aria-labelledby="season-over-next">
        <h2 id="season-over-next" className={styles.noteTitle}>
          What happens now
        </h2>
        <p className={styles.noteBody}>
          Results and the table stay here to look back on. Nobody new can join this season.
        </p>
      </section>
    </div>
  );
}
