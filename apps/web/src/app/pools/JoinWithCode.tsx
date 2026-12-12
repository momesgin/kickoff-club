'use client';

import { Button, buttonClassName, Icon, TextField } from '@kickoff/ui';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';

import { openInviteAction } from './actions.ts';
import styles from './pools.module.css';

interface JoinWithCodeProps {
  /** Open from the start, as when a broken invite or an old /join link sends the player here. */
  readonly open?: boolean;
}

/**
 * "Join with a link or code" on Your pools. Pressing it opens the field on the same page (#209).
 * Without JavaScript the link loads the page with the field open.
 */
export function JoinWithCode({ open: openAtStart = false }: JoinWithCodeProps) {
  const [open, setOpen] = useState(openAtStart);
  const [pressed, setPressed] = useState(false);
  const [state, action, pending] = useActionState(openInviteAction, null);
  const fieldRef = useRef<HTMLInputElement>(null);

  // The player pressed the button to type, so put the cursor in the field. Not on page load.
  useEffect(() => {
    if (pressed) fieldRef.current?.focus();
  }, [pressed]);

  if (!open) {
    return (
      <Link
        href="/pools?join=1"
        scroll={false}
        className={buttonClassName({ kind: 'outline', fullWidth: true })}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
          setPressed(true);
        }}
      >
        <Icon name="link" />
        Join with a link or code
      </Link>
    );
  }

  return (
    <form action={action} className={styles.joinForm} aria-label="Join a pool">
      <TextField
        label="Invite link or code"
        name="invite"
        required
        ref={fieldRef}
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
