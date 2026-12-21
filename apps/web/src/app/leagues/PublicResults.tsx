'use client';

import { Button, Notice, PoolRow } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import { joinPublicLeagueAction } from './actions.ts';
import styles from './pools.module.css';

import type { PoolLogoView } from '../../lib/pools/pool-logo.ts';
import type { JoinPublicState } from './actions.ts';

export interface PublicResult {
  readonly poolId: string;
  readonly name: string;
  /** "Premier League · 18 players". */
  readonly meta: string;
  readonly logo?: PoolLogoView;
}

const messages: Record<NonNullable<JoinPublicState>['status'], string> = {
  'not-found': 'That league isn’t public anymore. Ask its admin for an invite.',
  'rate-limited': 'That’s a lot of joins in a short time. Try again in an hour.',
  closed: 'That league’s season is over, so it can’t take new players.',
};

/**
 * Public leagues you're not in yet, from search on the Leagues page (#530). Join puts you in at
 * once and opens the league.
 */
export function PublicResults({ results }: { readonly results: readonly PublicResult[] }) {
  const [error, setError] = useState<JoinPublicState>(null);
  const [joining, setJoining] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <>
      {error && (
        <Notice kind="danger" live>
          {messages[error.status]}
        </Notice>
      )}
      <ul className={styles.list} aria-label="Public leagues you can join">
        {results.map((result) => (
          <li key={result.poolId}>
            <PoolRow
              name={result.name}
              meta={result.meta}
              access="public"
              {...(result.logo && { logo: result.logo })}
              action={
                <Button
                  kind="primary"
                  loading={pending && joining === result.poolId}
                  disabled={pending}
                  aria-label={`Join ${result.name}`}
                  onClick={() => {
                    setError(null);
                    setJoining(result.poolId);
                    startTransition(async () => {
                      setError(await joinPublicLeagueAction(result.poolId));
                    });
                  }}
                >
                  Join
                </Button>
              }
            />
          </li>
        ))}
      </ul>
    </>
  );
}
