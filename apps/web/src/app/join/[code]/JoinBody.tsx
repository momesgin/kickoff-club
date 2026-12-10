'use client';

import { Button, ChoiceCards, Notice } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import styles from '../join.module.css';
import { askToJoinAction } from './actions.ts';

import type { Claimable } from '../../../lib/pools/join.ts';
import type { AskToJoinState } from './actions.ts';
import type { ReactNode } from 'react';

const messages: Record<NonNullable<AskToJoinState>['status'], string> = {
  'not-found': 'This invite link doesn’t work anymore. Ask the pool admin for a new one.',
  'rate-limited': 'That’s a lot of requests in a short time. Try again in an hour.',
};

const NEW = 'new';

export interface JoinBodyProps {
  readonly code: string;
  /** Invited by email: joins without approval, unless they claim an imported row. */
  readonly invited: boolean;
  readonly adminName: string;
  /** Rows from the pool's imported table that nobody has claimed yet. */
  readonly claimable: readonly Claimable[];
  /** The pool preview, rendered on the server. */
  readonly children: ReactNode;
}

/**
 * The invite page before asking (Penpot `phone / join`): the pool, the "Already on their old
 * table?" choice when the pool has imported rows, and the button at the bottom.
 */
export function JoinBody({ code, invited, adminName, claimable, children }: JoinBodyProps) {
  const [claim, setClaim] = useState<string>(NEW);
  const [error, setError] = useState<AskToJoinState>(null);
  const [pending, startTransition] = useTransition();
  // Taking over an imported row always waits for the admin, invite or not.
  const joinsNow = invited && claim === NEW;

  return (
    <>
      <main className={styles.main}>
        {children}
        {joinsNow && (
          <Notice kind="info" icon="check">
            You were invited by email, so you’re in as soon as you join.
          </Notice>
        )}
        {claimable.length > 0 && (
          <section className={styles.claim} aria-labelledby="claim-title">
            <h2 id="claim-title" className={styles.overline}>
              Already on their old table?
            </h2>
            <p className={styles.meta}>
              {adminName} brought in earlier weeks. Pick your name to keep your points.
            </p>
            <ChoiceCards
              legend="Your row on the old table"
              showLegend={false}
              name="claim"
              value={claim}
              onChange={setClaim}
              options={[
                { value: NEW, label: 'I’m new here' },
                ...claimable.map((row) => ({ value: row.membershipId, label: row.label })),
              ]}
            />
          </section>
        )}
      </main>
      <div className={styles.actions}>
        {error && (
          <Notice kind="danger" live>
            {messages[error.status]}
          </Notice>
        )}
        <Button
          fullWidth
          loading={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              setError(await askToJoinAction(code, claim === NEW ? undefined : claim));
            });
          }}
        >
          {joinsNow ? 'Join pool' : 'Ask to join'}
        </Button>
      </div>
    </>
  );
}
