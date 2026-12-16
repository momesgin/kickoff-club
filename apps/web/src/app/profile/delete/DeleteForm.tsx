'use client';

import { Button, buttonClassName, Notice } from '@kickoff/ui';
import Link from 'next/link';
import { useActionState } from 'react';

import { deleteMyAccount } from '../actions.ts';
import styles from '../profile.module.css';

/** The second step of deleting an account: says exactly what goes, then one button. */
export function DeleteForm({ email }: { readonly email: string }) {
  const [state, action, pending] = useActionState(deleteMyAccount, null);
  return (
    <form action={action} className={styles.form}>
      <div className={styles.prose}>
        <p>This deletes {email} from Kickoff Club straight away. It can&apos;t be undone.</p>
        <ul>
          <li>Your account, your name and your settings</li>
          <li>Your place in every league, and every pick you made, sealed or open</li>
          <li>Every signed-in browser and device</li>
        </ul>
        <p>
          The other players&apos; tables will no longer list you. Emails we already sent stay in
          your inbox. You can sign up again later with the same address, as a new player.
        </p>
      </div>
      {state && (
        <Notice kind="danger" live>
          You&apos;re the only admin of {state.soleAdminOf.join(', ')}, and other players are still
          in it. Make someone else an admin from Manage first, so the league always has someone to
          run it.
        </Notice>
      )}
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Delete my account
      </Button>
      <Link href="/profile" className={buttonClassName({ kind: 'outline', fullWidth: true })}>
        Keep my account
      </Link>
    </form>
  );
}
