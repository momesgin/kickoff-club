import styles from './Logo.module.css';

export const BRAND_NAME = 'Kickoff Club';

export interface LogoProps {
  /**
   * `brand`: white K and lime check, for dark surfaces (the header, pool tiles).
   * `mono`: the whole mark in the current text colour, for light pages and print.
   */
  tone?: 'brand' | 'mono';
  /** `md` is 32px (the header), `lg` is 64px (sign-in and landing). */
  size?: 'md' | 'lg';
  /** Show "Kickoff Club" in plain type beside the mark. The K is never part of the word. */
  wordmark?: boolean;
  className?: string;
}

/** The Kickoff Club mark (design B9): a squared K with a lime check over the stem. */
export function Logo({ tone = 'brand', size = 'md', wordmark = false, className }: LogoProps) {
  const classes = [styles.logo, styles[tone], size === 'lg' && styles.lg, className]
    .filter(Boolean)
    .join(' ');

  // With the wordmark, the visible text is the accessible name and the mark is decoration.
  const a11y = wordmark ? { 'aria-hidden': true } : { role: 'img', 'aria-label': BRAND_NAME };

  return (
    <span className={classes}>
      <svg className={styles.mark} viewBox="0 0 32 32" focusable="false" {...a11y}>
        <path className={styles.letter} d="M5.44 5.12H10.56V26.88H5.44Z" />
        <path className={styles.letter} d="M17.104 16.32L25.552 26.88H18.992L13.104 19.52Z" />
        <path
          className={styles.check}
          d="M5.44 9.5L11.725 15.782L18.579 5.12H24.666L12.595 23.898L5.44 16.739Z"
        />
      </svg>
      {wordmark && <span className={styles.wordmark}>{BRAND_NAME}</span>}
    </span>
  );
}
