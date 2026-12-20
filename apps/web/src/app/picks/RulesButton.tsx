'use client';

import { Icon, Sheet } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './rules-button.module.css';

import type { RuleLine } from '../../lib/pools/rules.ts';

export interface RulesButtonProps {
  /** The player's leagues that the picks count in, each with its own scoring (#446). */
  readonly leagues: readonly { readonly poolName: string; readonly rules: readonly RuleLine[] }[];
  /** A line under the rules, e.g. that the tap and the score are separate (#468). */
  readonly note?: string;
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
 * sheet on phones, and in a dropdown under the button on wide screens: one league's under its
 * name, or each league's under a heading of its own, since one pick counts in all of them (#446).
 * A note on how picks are kept private ends the sheet (#407).
 */
export function RulesButton({ leagues, note }: RulesButtonProps) {
  const [only] = leagues;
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
        subtitle={leagues.length === 1 ? only?.poolName : undefined}
        anchorRef={buttonRef}
      >
        {leagues.length === 1 && only ? (
          <RuleList rules={only.rules} />
        ) : (
          leagues.map((league) => (
            <section key={league.poolName} className={styles.league}>
              <h3 className={styles.leagueName} dir="auto">
                {league.poolName}
              </h3>
              <RuleList rules={league.rules} />
            </section>
          ))
        )}
        {note !== undefined && <p className={styles.note}>{note}</p>}
        <p className={styles.privacy}>
          Your picks are encrypted on this device before they’re sent. Nobody can read them, not
          even the league admin, until the first kickoff. Until then, only this device can show
          them.
        </p>
      </Sheet>
    </>
  );
}
