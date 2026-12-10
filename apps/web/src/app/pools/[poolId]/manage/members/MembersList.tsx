'use client';

import { Button, MemberRow, Notice, OptionItem, Sheet } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import styles from '../manage.module.css';
import { runMemberAction } from './actions.ts';

import type { MemberAction, MemberView } from '../../../../../lib/pools/members.ts';

const options: Record<
  MemberAction,
  { label: (name: string) => string; description: string; danger?: boolean; confirm?: string }
> = {
  'make-co-admin': {
    label: () => 'Make co-admin',
    description: 'They can invite, remove and remind players. They never see picks early.',
  },
  'remove-co-admin': {
    label: () => 'Remove co-admin role',
    description: 'They stay in the pool as a player.',
  },
  'make-admin': {
    label: () => 'Hand over admin',
    description: 'They run the pool from now on. You stay on as a co-admin.',
    confirm: 'Hand over',
  },
  remove: {
    label: () => 'Remove from pool',
    description: 'Past points stay on the table, marked “left”. They can ask to join again.',
    danger: true,
    confirm: 'Remove',
  },
};

/** The members with a ⋮ sheet each for what the viewer may do (Penpot `phone / manage-member-menu`). */
export function MembersList({
  poolId,
  members,
}: {
  readonly poolId: string;
  readonly members: readonly MemberView[];
}) {
  const [open, setOpen] = useState<MemberView | null>(null);
  const [confirming, setConfirming] = useState<MemberAction | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const close = () => {
    setOpen(null);
    setConfirming(null);
  };
  const run = (member: MemberView, action: MemberAction) => {
    setFailed(false);
    startTransition(async () => {
      const done = await runMemberAction(poolId, member.membershipId, action);
      setFailed(!done);
      close();
    });
  };

  return (
    <>
      {failed && (
        <Notice kind="danger" live>
          That didn’t work: the member may have changed in the meantime. The list is up to date now.
        </Notice>
      )}
      <ul className={styles.list} aria-label="Players">
        {members.map((member) => (
          <li key={member.membershipId}>
            <MemberRow
              name={member.name}
              meta={member.meta}
              kind={member.kind}
              you={member.you}
              {...(member.actions.length > 0 && {
                onOptions: () => {
                  setOpen(member);
                },
              })}
            />
          </li>
        ))}
      </ul>
      <Sheet
        open={open !== null}
        onClose={close}
        title={open?.name ?? ''}
        subtitle={open?.summary ?? ''}
        variant="options"
      >
        {open &&
          confirming === null &&
          open.actions.map((action) => (
            <OptionItem
              key={action}
              label={options[action].label(open.name)}
              description={options[action].description}
              kind={options[action].danger ? 'danger' : 'default'}
              onClick={() => {
                if (options[action].confirm) setConfirming(action);
                else run(open, action);
              }}
            />
          ))}
        {open && confirming !== null && (
          <div className={styles.confirm}>
            <p className={styles.note}>
              {confirming === 'make-admin'
                ? `${open.name} becomes the admin and you a co-admin. Only they can hand it back.`
                : `${open.name} leaves the pool. Their past points stay on the table.`}
            </p>
            <Button
              kind="secondary"
              fullWidth
              loading={pending}
              onClick={() => {
                run(open, confirming);
              }}
            >
              {`${options[confirming].confirm ?? ''} ${open.name}`.trim()}
            </Button>
            <Button
              kind="outline"
              fullWidth
              disabled={pending}
              onClick={() => {
                setConfirming(null);
              }}
            >
              Back
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
