'use client';

import { Button, Notice } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import styles from '../join.module.css';
import { askToJoinAction } from './actions.ts';

import type { AskToJoinState } from './actions.ts';

const messages: Record<NonNullable<AskToJoinState>['status'], string> = {
  'not-found': 'This invite link doesn’t work anymore. Ask the league admin for a new one.',
  'rate-limited': 'That’s a lot of requests in a short time. Try again in an hour.',
  closed: 'This league’s season is over, so it can’t take new players.',
};

/**
 * The button at the bottom of the invite page, or of its card on wide screens: "Ask to join", or
 * "Join league" for someone the admin invited by email and in a public league.
 */
export function AskToJoin({
  code,
  invited,
  note,
}: {
  readonly code: string;
  readonly invited: boolean;
  /** What happens after the press, under the button on wide screens. */
  readonly note: string;
}) {
  const [error, setError] = useState<AskToJoinState>(null);
  const [pending, startTransition] = useTransition();

  return (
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
            setError(await askToJoinAction(code));
          });
        }}
      >
        {invited ? 'Join league' : 'Ask to join'}
      </Button>
      <p className={[styles.meta, styles.wideOnly].join(' ')}>{note}</p>
    </div>
  );
}
