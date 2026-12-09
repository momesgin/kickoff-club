import { kitOutline } from './kit-contrast.ts';
import styles from './Shirt.module.css';

import type { KitBackground } from './kit-contrast.ts';
import type { CSSProperties } from 'react';

export interface ShirtProps {
  /** The team's kit colour as `#rrggbb`, from the competition data. */
  colour: string;
  /**
   * `auto` outlines the shirt only in the theme where the colour would blend into the card
   * (white kits in light, very dark kits in dark). `true` / `false` force it.
   */
  outline?: 'auto' | boolean;
  /** What the shirt sits on, for the `auto` outline: a card, or the picked team box. */
  on?: KitBackground;
  /** The team name for screen readers. Leave it out when the name is shown next to the shirt. */
  label?: string;
  className?: string;
}

/** A team shirt in its kit colour (Penpot `shirt`). */
export function Shirt({ colour, outline = 'auto', on = 'card', label, className }: ShirtProps) {
  const auto = outline === 'auto' ? kitOutline(colour, on) : undefined;
  const classes = [
    styles.shirt,
    outline === true && styles.outline,
    auto?.light && styles.outlineOnLight,
    auto?.dark && styles.outlineOnDark,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };

  return (
    <svg
      className={classes}
      style={{ '--kit-colour': colour } as CSSProperties}
      viewBox="0 0 24 24"
      focusable="false"
      {...a11y}
    >
      <path
        className={styles.kit}
        d="M8 3L3.6 5.1L1.8 9.6L5.3 11L6.2 10V21H17.8V10L18.7 11L22.2 9.6L20.4 5.1L16 3C15.2 4.3 13.8 5 12 5C10.2 5 8.8 4.3 8 3Z"
      />
    </svg>
  );
}
