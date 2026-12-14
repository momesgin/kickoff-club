'use client';

import { Button } from '@kickoff/ui';
import { useState } from 'react';
import { flushSync } from 'react-dom';

import { applyChangeAction } from './actions.ts';
import styles from './assistant.module.css';
import { AssistantPanel } from './AssistantPanel.tsx';

/**
 * Opens or closes the sheet inside a view transition, so the floating button turns into the
 * sheet's Send button (and back) while the sheet slides. Browsers without view transitions, and
 * people who turn motion off, get the sheet's own slide instead.
 */
const withMorph = (update: () => void) => {
  const root = document.documentElement;
  if (
    typeof document.startViewTransition !== 'function' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update();
    return;
  }
  root.dataset.assistantMorph = '';
  const transition = document.startViewTransition(() => {
    // The browser takes its second picture when this returns, so React has to render by then.
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync
    flushSync(update);
  });
  void transition.finished.finally(() => {
    delete root.dataset.assistantMorph;
  });
};

/** The floating button in the bottom corner of the Manage pages that opens the assistant (#370). */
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
      <Button
        className={styles.fab}
        iconStart="sparkle"
        aria-label="Pool assistant"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          withMorph(() => {
            setOpen(true);
          });
        }}
      >
        {null}
      </Button>
      <AssistantPanel
        poolId={poolId}
        poolName={poolName}
        open={open}
        onClose={() => {
          withMorph(() => {
            setOpen(false);
          });
        }}
        apply={applyChangeAction}
      />
    </>
  );
}
