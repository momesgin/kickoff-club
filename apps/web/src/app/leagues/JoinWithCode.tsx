'use client';

import { Button, buttonClassName, Icon, TextField } from '@kickoff/ui';
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { openInviteAction } from './actions.ts';
import styles from './pools.module.css';

interface JoinWithCodeProps {
  /** Open from the start, as when a broken invite or an old /join link sends the player here. */
  readonly open?: boolean;
  /** The button fills its column, as at the foot of the page. Beside the title it doesn't (#556). */
  readonly fullWidth?: boolean;
}

/**
 * "Join with a link or code" on Your pools. Pressing it opens the field on the same page (#209).
 * Without JavaScript the link loads the page with the field open.
 */
export function JoinWithCode({ open: openAtStart = false, fullWidth = true }: JoinWithCodeProps) {
  const [open, setOpen] = useState(openAtStart);
  const [state, action, pending] = useActionState(openInviteAction, null);

  if (!open) {
    return (
      <Link
        href="/leagues?join=1"
        scroll={false}
        className={buttonClassName({ kind: 'outline', fullWidth })}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        <Icon name="link" />
        Join with a link or code
      </Link>
    );
  }

  return (
    <form action={action} className={styles.joinForm} aria-label="Join a league">
      <TextField
        label="Invite link or code"
        name="invite"
        required
        focusOnMount
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="Got a QR code? Scan it with your phone camera instead."
        error={state?.error}
      />
      <Button type="submit" kind="outline" fullWidth loading={pending}>
        Open invite
      </Button>
    </form>
  );
}

/** The invite field and its button in one row, for Join in the phone header (LeagueActions). */
export function JoinRow() {
  const [state, action, pending] = useActionState(openInviteAction, null);

  return (
    <form action={action} className={styles.joinRow} aria-label="Join a league">
      <TextField
        label="Invite link or code"
        hideLabel
        placeholder="Invite link or code"
        name="invite"
        required
        focusOnMount
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        error={state?.error}
        className={styles.joinField}
      />
      <Button type="submit" loading={pending}>
        Open
      </Button>
    </form>
  );
}
