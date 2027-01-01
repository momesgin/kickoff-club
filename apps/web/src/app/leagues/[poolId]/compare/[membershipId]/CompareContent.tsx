import { EmptyState, HeadToHead, PickDuel } from '@kickoff/ui';

import styles from './compare.module.css';

import type { CompareView } from '../../../../../lib/compare/view.ts';

/**
 * Matchweeks won by each of you, your numbers side by side, and the latest matchweek's matches
 * where you picked differently. In the popup over the table (#709) the matches sit beside the
 * numbers, not under them.
 */
export function CompareContent({
  view: { theirName, roundLabel, shared },
  popup = false,
}: {
  readonly view: CompareView;
  readonly popup?: boolean;
}) {
  const roundName = roundLabel.toLowerCase();
  if (shared === undefined) {
    return (
      <div className={popup ? styles.bare : undefined}>
        <EmptyState
          icon="clock"
          heading="Nothing to compare yet"
          body={`This fills in after the first ${roundName} that counts for both you and ${theirName}.`}
        />
      </div>
    );
  }
  const { yourName, finished, totals, latest, duels } = shared;
  return (
    <div className={popup ? styles.sides : styles.stack}>
      <div className={styles.section}>
        <HeadToHead
          yourName={yourName}
          theirName={theirName}
          wonLabel={`${roundName}s won`}
          {...totals}
        />
        <p className={styles.note}>
          {finished === 0
            ? `Counts once the first ${roundName} you both played is finished.`
            : `From the ${finished === 1 ? roundName : `${String(finished)} ${roundName}s`} that ${finished === 1 ? 'counts' : 'count'} for both of you.`}
        </p>
      </div>
      <section className={styles.section} aria-labelledby="differed">
        <h2 id="differed" className={styles.overline}>
          {`${roundLabel} ${String(latest)} · where you differed`}
        </h2>
        {duels.length === 0 ? (
          <p className={styles.note}>You both picked the same in every match.</p>
        ) : (
          <ul className={styles.duels}>
            {duels.map(({ id, ...duel }) => (
              <li key={id}>
                <PickDuel {...duel} theirName={theirName} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
