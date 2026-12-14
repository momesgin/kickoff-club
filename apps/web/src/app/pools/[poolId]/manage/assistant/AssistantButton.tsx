'use client';

import { useState } from 'react';

import { applyChangeAction } from './actions.ts';
import styles from './assistant.module.css';
import { AssistantPanel } from './AssistantPanel.tsx';

/** Opens the pool assistant from the Manage title row (#370). */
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
        className={styles.opener}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        Assistant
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
