'use client';

import { Icon, Sheet } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './rules-button.module.css';

import type { RuleLine } from '../../../../lib/pools/rules.ts';

export interface RulesButtonProps {
  readonly poolName: string;
  readonly rules: readonly RuleLine[];
}

/**
 * The info button next to the My picks title (#261). It opens the pool's scoring rules in the
 * bottom sheet on phones, and in a dropdown under the button on wide screens. A note on how picks
 * are kept private ends the sheet (#407).
 */
export function RulesButton({ poolName, rules }: RulesButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="info" />
        <span className={styles.label}>Scoring rules</span>
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title="Scoring rules"
        subtitle={poolName}
        anchorRef={buttonRef}
      >
        <dl className={styles.rules}>
          {rules.map((rule) => (
            <div key={rule.label} className={styles.rule}>
              <dt>{rule.label}</dt>
              <dd>{rule.value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.privacy}>
          Your picks are encrypted on this device before they’re sent. Nobody can read them, not
          even the pool admin, until the first kickoff. Until then, only this device can show them.
        </p>
      </Sheet>
    </>
  );
}
