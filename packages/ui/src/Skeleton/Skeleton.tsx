import styles from './Skeleton.module.css';

import type { CSSProperties } from 'react';

export interface SkeletonProps {
  /** The Penpot `Kind`: a text line, an avatar circle, or a block such as a card or button. */
  kind?: 'line' | 'circle' | 'block';
  /** A CSS width, e.g. `60%`. Lines default to full width. */
  width?: string;
  className?: string;
}

/**
 * A grey placeholder shaped like the content that is loading (Penpot `skeleton`). It is hidden
 * from screen readers: mark the region that is loading with `aria-busy` and say "Loading" once
 * in a status message instead of reading out a row of shapes.
 */
export function Skeleton({ kind = 'line', width, className }: SkeletonProps) {
  return (
    <span
      className={[styles.skeleton, styles[kind], className].filter(Boolean).join(' ')}
      style={width ? ({ '--width': width } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}
