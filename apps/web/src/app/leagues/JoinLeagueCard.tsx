'use client';

import { Button, PoolLogo } from '@kickoff/ui';
import { useActionState } from 'react';

import styles from './pools.module.css';

import type { PoolLogoView } from '../../lib/pools/pool-logo.ts';
import type { JoinLeagueState } from './actions.ts';

interface JoinLeagueCardProps {
  /** The league's name, e.g. EPL. */
  readonly name: string;
  readonly competitionName: string;
  readonly seasonName: string;
  readonly logo: PoolLogoView;
  /** The player's own name, as other players will see it. */
  readonly playerName: string;
  readonly action: (previous: JoinLeagueState) => Promise<JoinLeagueState>;
}

/**
 * A league that Kickoff Club runs, like EPL, on the Leagues tab for a player who isn't in it yet
 * (#450). It says who sees what before the player joins, and one tap joins.
 */
export function JoinLeagueCard({
  name,
  competitionName,
  seasonName,
  logo,
  playerName,
  action,
}: JoinLeagueCardProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const headingId = `join-${name}`;
  return (
    <form action={formAction} className={styles.joinCard} aria-labelledby={headingId}>
      <div className={styles.joinCardHead}>
        <PoolLogo {...logo} />
        <div className={styles.joinCardTitle}>
          <h2 id={headingId} className={styles.joinCardName}>
            {name}
          </h2>
          <p className={styles.joinCardMeta}>
            {competitionName} {seasonName} · run by Kickoff Club
          </p>
        </div>
      </div>
      <ul className={styles.joinCardPoints}>
        <li>Play against everyone in Kickoff Club. Your picks count here too.</li>
        <li>You can’t leave {name} until the season ends.</li>
      </ul>
      <p className={styles.note} dir="auto">
        Other players see your name, “{playerName}”, and your picks after kickoff. You can change
        your name in Profile.
      </p>
      {state && (
        <p className={styles.joinCardError} role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" kind="outline" fullWidth loading={pending}>
        Join {name}
      </Button>
    </form>
  );
}
