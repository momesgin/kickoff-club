import { Notice } from '../Notice/Notice.tsx';
import styles from './FixedRules.module.css';

import type { ReactNode } from 'react';

export interface FixedRule {
  label: string;
  value: string;
}

export interface FixedRulesProps {
  /** Why the rules can't change, e.g. "Same for every pool". Shown with a lock. */
  note: ReactNode;
  rules: readonly FixedRule[];
  className?: string;
}

/**
 * Rules nobody can change, as plain text with no card or rows (#311), so they don't look like
 * settings next to the ones you can edit.
 */
export function FixedRules({ note, rules, className }: FixedRulesProps) {
  return (
    <div className={[styles.root, className].filter(Boolean).join(' ')}>
      <Notice kind="info" icon="lock">
        {note}
      </Notice>
      <dl className={styles.list}>
        {rules.map((rule) => (
          <div key={rule.label}>
            <dt className={styles.label}>{rule.label}</dt>
            <dd className={styles.value}>{rule.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
