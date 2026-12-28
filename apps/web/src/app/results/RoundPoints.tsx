import { StatCard } from '@kickoff/ui';

import styles from './results.module.css';

import type { RoundPointsView } from '../../lib/results/view.ts';

/**
 * The cards on top of Results (#495): the player's points for the round from their score picks,
 * and how many were exact scores and right results. The same flat cards as a league's Picks tab.
 */
export function RoundPoints({
  summary,
  roundLabel,
}: {
  summary: RoundPointsView;
  /** "matchweek", for "Your points this matchweek". */
  roundLabel: string;
}) {
  const { points, exact, result } = summary;
  return (
    <section className={styles.statCards} aria-label={`Your points this ${roundLabel}`}>
      <StatCard value={String(points)} label="Your points" />
      <StatCard value={String(exact)} label={exact === 1 ? 'Exact score' : 'Exact scores'} />
      <StatCard value={String(result)} label={result === 1 ? 'Right result' : 'Right results'} />
    </section>
  );
}
