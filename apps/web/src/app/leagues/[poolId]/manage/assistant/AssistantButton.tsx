'use client';

import { Icon } from '@kickoff/ui';
import { useState } from 'react';

import { applyChangeAction } from './actions.ts';
import styles from './assistant.module.css';
import { AssistantPanel } from './AssistantPanel.tsx';

/**
 * The floating button in the bottom corner of the Manage pages that opens the assistant (#370). It
 * fades out while the sheet is open, and back in once the sheet has closed.
 */
export function AssistantButton({
  poolId,
  poolName,
}: {
  readonly poolId: string;
  readonly poolName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.fab}
        aria-label="League assistant"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="sparkle" className={styles.fabIcon} />
      </button>
      <AssistantPanel
        poolId={poolId}
        poolName={poolName}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        apply={applyChangeAction}
      />
    </>
  );
}
