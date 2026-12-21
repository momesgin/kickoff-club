import styles from './results.module.css';

import type { RoundPointsView } from '../../lib/results/view.ts';

/**
 * The box on top of Results (#495): the player's points for the round from their score picks, and
 * how many were exact scores and right results.
 */
export function RoundPoints({
  summary,
  roundLabel,
}: {
  summary: RoundPointsView;
  /** "Matchweek", for "points this matchweek". */
  roundLabel: string;
}) {
  const { points, exact, result } = summary;
  return (
    <section className={styles.roundPoints} aria-label={`Your points this ${roundLabel}`}>
      <p className={styles.pointsTotal}>
        <span className={styles.pointsValue}>{points}</span>
        <span className={styles.pointsLabel}>
          <span className={styles.pointsWord}>{points === 1 ? 'point' : 'points'}</span>
          <span>this {roundLabel}</span>
        </span>
      </p>
      <dl className={styles.pointsSplit}>
        <div>
          <dt>{exact === 1 ? 'exact score' : 'exact scores'}</dt>
          <dd>{exact}</dd>
        </div>
        <div>
          <dt>{result === 1 ? 'right result' : 'right results'}</dt>
          <dd>{result}</dd>
        </div>
      </dl>
    </section>
  );
}
