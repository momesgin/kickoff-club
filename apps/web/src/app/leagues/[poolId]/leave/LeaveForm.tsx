'use client';

import { Button, buttonClassName } from '@kickoff/ui';
import Link from 'next/link';
import { useActionState } from 'react';

import styles from './leave.module.css';

import type { LeavePoolState } from './actions.ts';

/** Leaving a pool (#438): says what happens to the player's points and emails, then one button. */
export function LeaveForm({
  poolName,
  points,
  action,
}: {
  readonly poolName: string;
  readonly points: number;
  readonly action: (previous: LeavePoolState) => Promise<LeavePoolState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.prose}>
        <p>You’ll leave {poolName} straight away.</p>
        <ul>
          <li>
            Your {String(points)} {points === 1 ? 'point stays' : 'points stay'} on the table,
            marked “left”.
          </li>
          <li>You won’t get its reminders or emails.</li>
          <li>You can ask to join again with the invite link.</li>
        </ul>
      </div>
      {state && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Leave {poolName}
      </Button>
      <Link href="/leagues" className={buttonClassName({ kind: 'outline', fullWidth: true })}>
        Stay in the league
      </Link>
    </form>
  );
}
