import styles from './Divider.module.css';

import type { ReactNode } from 'react';

export interface DividerProps {
  /**
   * Centred text instead of the line, e.g. the kickoff time heading a group of matches
   * ("Sat 13 Dec · 15:00"). Shown in capitals. Leave it out for a plain line.
   */
  label?: ReactNode;
  /** The element the label renders as. Use a heading when it titles the rows below it. */
  as?: 'h2' | 'h3' | 'h4' | 'p';
  className?: string;
}

/** A horizontal rule, or a centred label in its place (Penpot `divider`, Label yes/no). */
export function Divider({ label, as: Label = 'p', className }: DividerProps) {
  const classes = [styles.divider, className].filter(Boolean).join(' ');
  if (label === undefined) return <hr className={classes} />;

  return <Label className={[styles.label, className].filter(Boolean).join(' ')}>{label}</Label>;
}
