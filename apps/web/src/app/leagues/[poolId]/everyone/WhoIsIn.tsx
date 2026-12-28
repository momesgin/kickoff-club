import { ActionRow } from '@kickoff/ui';

import styles from './who-is-in.module.css';

import type { TurnoutView } from '../../../../lib/pools/matchweek.ts';

/**
 * Who is in for the open round, for every player in the league (#594). It says only whether
 * someone has picked, never what.
 */
export function WhoIsIn({ view }: { view: TurnoutView }) {
  return (
    <section className={styles.whoIsIn} aria-labelledby="who-is-in">
      <h2 id="who-is-in" className={styles.count}>
        {view.inLine}
      </h2>
      {view.stillToPick.length > 0 && (
        <>
          <h3 className={styles.overline}>Still to pick</h3>
          <ul className={styles.list}>
            {view.stillToPick.map((row) => (
              <li key={row.membershipId}>
                <ActionRow name={row.name} detail={row.detail} actions={null} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
