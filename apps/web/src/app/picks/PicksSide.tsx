import { PoolRow } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';
import styles from './picks-side.module.css';

import type { SideLeague } from '../../lib/picks/side.ts';
import type { RuleLine } from '../../lib/pools/rules.ts';

export interface PicksSideProps {
  readonly leagues: readonly SideLeague[];
  /** The score leagues' one rule, or none when the player has no score league. */
  readonly rules: readonly RuleLine[];
  /** One note for each home or away league. */
  readonly notes: readonly string[];
}

/**
 * The side panel on My picks under the tracker, on wide screens only (#555): the player's leagues
 * with where they stand, then how points work, the same rules as the info button's sheet.
 */
export function PicksSide({ leagues, rules, notes }: PicksSideProps) {
  return (
    <>
      <section className={styles.section} aria-labelledby="picks-side-leagues">
        <h2 id="picks-side-leagues" className={styles.overline}>
          Your leagues
        </h2>
        <ul className={styles.list}>
          {leagues.map((league) => (
            <li key={league.poolId}>
              <PoolRow
                name={league.name}
                meta={league.meta}
                href={league.href}
                logo={league.logo}
                linkAs={AppLink}
              />
            </li>
          ))}
        </ul>
      </section>
      {(rules.length > 0 || notes.length > 0) && (
        <section className={styles.section} aria-labelledby="picks-side-points">
          <h2 id="picks-side-points" className={styles.overline}>
            How points work
          </h2>
          {rules.length > 0 && (
            <dl className={styles.rules}>
              {rules.map((rule) => (
                <div key={rule.label} className={styles.rule}>
                  <dt>{rule.label}</dt>
                  <dd>{rule.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {notes.map((note) => (
            <p key={note} className={styles.note} dir="auto">
              {note}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
