import styles from './Badge.module.css';

import type { ComponentPropsWithRef } from 'react';

export type BadgeKind = 'strong' | 'brand' | 'neutral' | 'danger' | 'warning' | 'success';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
  /**
   * The Penpot `Kind`. Colour backs up the text, never replaces it: "Missed" says missed in any
   * colour. Examples: strong "Admin", brand "+3 exact", neutral "FT" / "Imported", danger
   * "Missed", warning "Postponed", success "Read".
   */
  kind?: BadgeKind;
}

/** A short status label. Long text is cut with an ellipsis; keep labels to a word or two. */
export function Badge({ kind = 'neutral', className, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={[styles.badge, styles[kind], className].filter(Boolean).join(' ')} />
  );
}
