import styles from './CheckBadge.module.css';

export interface CheckBadgeProps {
  /**
   * What the tick means, for screen readers (for example "Your pick"). Leave it out when the
   * text beside it already says so.
   */
  label?: string;
  className?: string;
}

/** The round tick from Penpot `check-badge`, shown next to the team you picked. */
export function CheckBadge({ label, className }: CheckBadgeProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      className={[styles.checkBadge, className].filter(Boolean).join(' ')}
      viewBox="0 0 16 16"
      focusable="false"
      {...a11y}
    >
      <path
        d="M5.1 8.2L6.95 10.1L10.9 5.9"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
