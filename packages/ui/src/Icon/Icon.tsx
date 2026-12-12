import styles from './Icon.module.css';
import { icons } from './icons.ts';

import type { IconName } from './icons.ts';

export interface IconProps {
  name: IconName;
  /** `md` is 20px (the Penpot size), `sm` is 16px. Both scale with the user's text size. */
  size?: 'sm' | 'md';
  /**
   * What the icon means, for screen readers. Leave it out when the icon is decorative or sits
   * next to text that already says the same thing; it is then hidden from assistive tech.
   */
  label?: string;
  className?: string;
}

/** An icon from the Penpot library. It takes the colour of the surrounding text. */
export function Icon({ name, size = 'md', label, className }: IconProps) {
  const shape: { kind: 'stroke' | 'fill'; d: string; viewBox?: string } = icons[name];
  const { kind, d } = shape;
  const classes = [styles.icon, size === 'sm' && styles.sm, className].filter(Boolean).join(' ');
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };

  return (
    <svg className={classes} viewBox={shape.viewBox ?? '0 0 20 20'} focusable="false" {...a11y}>
      {kind === 'stroke' ? (
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path d={d} fill="currentColor" />
      )}
    </svg>
  );
}
