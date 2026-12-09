import styles from './Divider.module.css';

import type { ReactNode } from 'react';

export interface DividerProps {
  /**
   * Text centred between two lines, e.g. the kickoff time heading a group of matches
   * ("Sat 13 Dec · 15:00"). Shown in capitals. Leave it out for a plain line.
   */
  label?: ReactNode;
  /** The element the label renders as. Use a heading when it titles the rows below it. */
  as?: 'h2' | 'h3' | 'h4' | 'p';
  className?: string;
}

/** A horizontal rule, optionally with a centred label (Penpot `divider`, Label yes/no). */
export function Divider({ label, as: Label = 'p', className }: DividerProps) {
  const classes = [styles.divider, className].filter(Boolean).join(' ');
  if (label === undefined) return <hr className={classes} />;

  return (
    <div className={[classes, styles.labelled].join(' ')}>
      <span className={styles.line} aria-hidden="true" />
      <Label className={styles.label}>{label}</Label>
      <span className={styles.line} aria-hidden="true" />
    </div>
  );
}
