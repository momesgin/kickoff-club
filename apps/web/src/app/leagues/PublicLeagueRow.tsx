'use client';

import { Button, Notice, PoolRow } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import { joinPublicLeagueAction } from './actions.ts';
import styles from './pools.module.css';

import type { PoolLogoView } from '../../lib/pools/pool-logo.ts';
import type { JoinPublicState } from './actions.ts';

export interface PublicLeague {
  readonly poolId: string;
  readonly name: string;
  /** "18 players". */
  readonly meta: string;
  readonly logo?: PoolLogoView;
}

const messages: Record<NonNullable<JoinPublicState>['status'], string> = {
  'not-found': 'That league isn’t public anymore. Ask its admin for an invite.',
  'rate-limited': 'That’s a lot of joins in a short time. Try again in an hour.',
  closed: 'That league’s season is over, so it can’t take new players.',
};

/** A public league you're not in yet (#530). Join puts you in at once and opens the league. */
export function PublicLeagueRow({ league }: { readonly league: PublicLeague }) {
  const [error, setError] = useState<JoinPublicState>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className={styles.joinable}>
      <PoolRow
        name={league.name}
        meta={league.meta}
        access="public"
        {...(league.logo && { logo: league.logo })}
        action={
          <Button
            kind="primary"
            loading={pending}
            disabled={pending}
            aria-label={`Join ${league.name}`}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                setError(await joinPublicLeagueAction(league.poolId));
              });
            }}
          >
            Join
          </Button>
        }
      />
      {error && (
        <Notice kind="danger" live>
          {messages[error.status]}
        </Notice>
      )}
    </div>
  );
}
