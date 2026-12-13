'use client';

import { ActionRow, Button, Notice } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import styles from '../../manage.module.css';
import { remindAction } from './actions.ts';

import type { StillToPick as Row } from '../../../../../../lib/pools/matchweek.ts';

/** The "Still to pick" list with an email reminder per player and Email all. */
export function StillToPick({
  poolId,
  rows,
  remindable,
}: {
  readonly poolId: string;
  readonly rows: readonly Row[];
  readonly remindable: readonly string[];
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const remind = (key: string, membershipIds: readonly string[]) => {
    setNotice(null);
    setBusy(key);
    startTransition(async () => {
      const result = await remindAction(poolId, membershipIds);
      if (result === 'rate-limited') setNotice('That’s a lot of reminders. Try again in an hour.');
      else if (result.failed > 0)
        setNotice(
          `${String(result.failed)} ${result.failed === 1 ? 'email' : 'emails'} didn’t send. Try again in a minute.`,
        );
      setBusy(null);
    });
  };

  return (
    <section className={styles.section} aria-labelledby="still-to-pick">
      <div className={styles.sectionHead}>
        <h2 id="still-to-pick" className={styles.overline}>
          Still to pick
        </h2>
        {remindable.length > 1 && (
          <button
            type="button"
            className={styles.textButton}
            disabled={pending}
            onClick={() => {
              remind('all', remindable);
            }}
          >
            {`Email all ${String(remindable.length)}`}
          </button>
        )}
      </div>
      {notice && (
        <Notice kind="danger" live>
          {notice}
        </Notice>
      )}
      <ul className={styles.list}>
        {rows.map((row) => (
          <li key={row.membershipId}>
            <ActionRow
              name={row.name}
              detail={row.detail}
              actions={
                row.state === 'remind' ? (
                  <Button
                    kind="outline"
                    iconStart="mail"
                    aria-label={`Email ${row.name} a reminder`}
                    loading={pending && (busy === row.membershipId || busy === 'all')}
                    disabled={pending}
                    onClick={() => {
                      remind(row.membershipId, [row.membershipId]);
                    }}
                  >
                    Email
                  </Button>
                ) : row.state === 'sent' ? (
                  <Button
                    kind="outline"
                    iconStart="check"
                    disabled
                    aria-label={`Reminder emailed to ${row.name}`}
                  >
                    Emailed
                  </Button>
                ) : null
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
