'use client';

import { Icon, Sheet } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './rules-button.module.css';

import type { RuleLine } from '../../lib/pools/rules.ts';

export interface RulesButtonProps {
  /** The score leagues' one rule, or none when the player has no score league (#491). */
  readonly rules: readonly RuleLine[];
  /** One note for each home or away league, under the rule (#491). */
  readonly notes: readonly string[];
  /** "Your picks count in EPL and Brothers.": the line under the sheet's title (#489). */
  readonly countsIn: string;
}

const RuleList = ({ rules }: { readonly rules: readonly RuleLine[] }) => (
  <dl className={styles.rules}>
    {rules.map((rule) => (
      <div key={rule.label} className={styles.rule}>
        <dt>{rule.label}</dt>
        <dd>{rule.value}</dd>
      </div>
    ))}
  </dl>
);

/**
 * The info button next to the My picks title (#261). It opens the scoring rules in the bottom
 * sheet on phones, and in a dropdown under the button on wide screens. The sheet first says which
 * leagues the picks count in (#489), then lists the one score rule, with a note for each home or
 * away league (#491). A note on how picks are kept private ends the sheet (#407).
 */
export function RulesButton({ rules, notes, countsIn }: RulesButtonProps) {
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
        subtitle={countsIn}
        anchorRef={buttonRef}
      >
        {rules.length > 0 && <RuleList rules={rules} />}
        {notes.map((note) => (
          <p key={note} className={styles.note} dir="auto">
            {note}
          </p>
        ))}
        <p className={styles.privacy}>
          Your picks are encrypted on this device before they’re sent. Nobody can read them, not
          even the league admin, until the first kickoff. Until then, only this device can show
          them.
        </p>
      </Sheet>
    </>
  );
}
