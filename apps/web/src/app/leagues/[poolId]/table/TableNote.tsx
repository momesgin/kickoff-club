import styles from './table.module.css';

/**
 * The note under the season table. The Last 5 sentence shows only where the table has that column
 * (#592): `wideOnly` hides them both on phones.
 */
export function TableNote({ scoreLeague }: { scoreLeague: boolean }) {
  return (
    <p className={styles.note}>
      <span className={styles.wideOnly}>
        Last 5 shows each player’s points in their last five rounds.{' '}
      </span>
      Ties share the place.
      {scoreLeague &&
        ' Exact counts exact scores (3 points each). Result counts right results that weren’t the exact score (1 point each).'}
    </p>
  );
}
