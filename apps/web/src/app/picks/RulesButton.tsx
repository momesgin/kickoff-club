'use client';

import { Icon, Notice, Sheet } from '@kickoff/ui';
import { useId, useRef, useState } from 'react';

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
 * sheet on phones, and in a dropdown under the button on wide screens. How picks are kept private
 * sits above the title, apart from the rules (#407, #546). Under the title it says which leagues
 * the picks count in (#489), then the one score rule and the home or away leagues' notes (#491).
 */
export function RulesButton({ rules, notes, countsIn }: RulesButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pointsId = useId();
  const homeAwayId = useId();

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
        lead={
          <Notice kind="info" className={styles.privacy}>
            Your picks are encrypted on this device before they’re sent. Nobody can read them until
            the first match starts, not the league admin and not Kickoff Club itself. Until then,
            only this device can show them.
          </Notice>
        }
      >
        {rules.length > 0 && (
          <section className={styles.section} aria-labelledby={pointsId}>
            <h3 id={pointsId} className={styles.overline}>
              Points
            </h3>
            <RuleList rules={rules} />
          </section>
        )}
        {notes.length > 0 && (
          <section className={styles.section} aria-labelledby={homeAwayId}>
            <h3 id={homeAwayId} className={styles.overline}>
              Home or Away leagues
            </h3>
            {notes.map((note) => (
              <p key={note} className={styles.note} dir="auto">
                {note}
              </p>
            ))}
          </section>
        )}
      </Sheet>
    </>
  );
}
