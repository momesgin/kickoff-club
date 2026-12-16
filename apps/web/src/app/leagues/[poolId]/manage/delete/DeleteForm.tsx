'use client';

import { Button, buttonClassName, TextField } from '@kickoff/ui';
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { poolNameMatches } from '../../../../../lib/pools/delete.ts';
import styles from './delete.module.css';

import type { DeletePoolState } from './actions.ts';

/**
 * Deleting a pool (#404): says what goes and that each player gets an email, then asks for the
 * pool's name so the button can't be pressed by mistake.
 */
export function DeleteForm({
  poolName,
  playerCount,
  poolId,
  action,
}: {
  readonly poolName: string;
  readonly playerCount: number;
  readonly poolId: string;
  readonly action: (previous: DeletePoolState, form: FormData) => Promise<DeletePoolState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [typed, setTyped] = useState('');
  const others = playerCount - 1;
  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.prose}>
        <p>
          This deletes {poolName} for{' '}
          {others > 0
            ? `you and ${String(others)} ${others === 1 ? 'other player' : 'other players'}`
            : 'you'}{' '}
          straight away. It can&apos;t be undone.
        </p>
        <ul>
          <li>Every pick, sealed or open, and every table</li>
          <li>The invite link, the league image and the rules</li>
          <li>Anyone waiting to join</li>
        </ul>
        <p>
          Each player gets an email that the league is gone, with where they finished. Their other
          leagues and their accounts stay as they are.
        </p>
      </div>
      <TextField
        label={`Type ${poolName} to confirm`}
        name="name"
        autoComplete="off"
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
        error={state?.error}
      />
      <Button
        type="submit"
        kind="secondary"
        fullWidth
        loading={pending}
        disabled={!poolNameMatches(typed, poolName)}
      >
        Delete {poolName}
      </Button>
      <Link
        href={`/leagues/${poolId}/manage/settings`}
        className={buttonClassName({ kind: 'outline', fullWidth: true })}
      >
        Keep the league
      </Link>
    </form>
  );
}
