'use client';

import { Button, Icon } from '@kickoff/ui';
import { useActionState } from 'react';

import styles from './next-season.module.css';

import type { StartNextSeasonState } from './actions.ts';

/**
 * Start the next season (#413), on Matchweek of a finished pool, for its admin. Says what carries
 * over and what starts fresh, so one press is enough: nothing is lost, as the finished pool stays.
 */
export function NextSeasonCard({
  poolName,
  seasonName,
  players,
  fromHomeAway = false,
  action,
}: {
  readonly poolName: string;
  /** The season to start, "2027/28". */
  readonly seasonName: string;
  /** Players carried over, the admin included. */
  readonly players: number;
  /** This season's players tap Home or Away. The new one uses score picks, like every league. */
  readonly fromHomeAway?: boolean;
  readonly action: (
    previous: StartNextSeasonState,
    form: FormData,
  ) => Promise<StartNextSeasonState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const title = `Start ${seasonName}`;
  return (
    <>
      <form action={formAction} className={styles.card} aria-label={title}>
        <div className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.lead}>
            The new fixtures are out. Start a new season for {poolName}.
          </p>
        </div>
        <div className={styles.group}>
          <h3 className={styles.groupTitle}>Carries over</h3>
          <ul className={styles.list}>
            <li>
              <Icon name="check" />
              Name, logo and team logos
            </li>
            {!fromHomeAway && (
              <li>
                <Icon name="check" />
                Score picks: 3 for the exact score, 1 for the right result
              </li>
            )}
            <li>
              <Icon name="check" />
              {`${String(players)} ${players === 1 ? 'player' : 'players'}, in the same roles`}
            </li>
          </ul>
        </div>
        <div className={styles.group}>
          <h3 className={styles.groupTitle}>Starts fresh</h3>
          <ul className={styles.list}>
            <li>
              <span className={styles.dash} aria-hidden="true">
                –
              </span>
              Points, picks and the table
            </li>
            <li>
              <span className={styles.dash} aria-hidden="true">
                –
              </span>
              Invite link (a new one)
            </li>
          </ul>
        </div>
        {fromHomeAway && (
          <p className={styles.note}>
            The new season uses score picks: 3 for the exact score, 1 for the right result.
          </p>
        )}
        <p className={styles.note}>
          Each player gets an email. Anyone not playing can leave the league from there.
        </p>
        {state && (
          <p className={styles.error} role="alert">
            {state.error}
          </p>
        )}
        <Button type="submit" kind="primary" fullWidth loading={pending}>
          {title}
        </Button>
      </form>
      <p className={styles.after}>This season stays as a finished league.</p>
    </>
  );
}
