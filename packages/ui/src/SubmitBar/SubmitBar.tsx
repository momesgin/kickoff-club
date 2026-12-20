import { Icon } from '../Icon/Icon.tsx';
import styles from './SubmitBar.module.css';

import type { ReactNode } from 'react';

export interface SubmitBarProps {
  /** Usually the matchweek, e.g. "Matchweek 15". */
  title: ReactNode;
  /**
   * The line under the title: when picks lock, and how saving is going, e.g.
   * "Saved · Locks in 1d 16h", "Saving…" or "Locked at 15:00".
   */
  detail: ReactNode;
  /** `warning` or `danger` when some picks aren't saved: colours the line and the count. */
  tone?: 'default' | 'warning' | 'danger';
  picked: number;
  total: number;
  /** How many picks the server holds. Shown instead of the picked count while `tone` is set. */
  saved?: number;
  /** The server holds a pick for every match: the count turns into "All 10 saved". */
  allSaved?: boolean;
  /** The deadline has passed: the count stays as it was. */
  locked?: boolean;
  /** Builds the count text, for translations. Defaults to "6 of 10 picked". */
  countLabel?: (picked: number, total: number) => string;
  /** Builds the count text while some picks aren't saved. Defaults to "9 of 10 saved". */
  savedLabel?: (saved: number, total: number) => string;
  /** Builds the text once every pick is saved. Defaults to "All 10 saved". */
  allSavedLabel?: (total: number) => string;
  /**
   * Two or more counts, one line each, in place of the single picked count, for a player whose
   * leagues need different parts of a pick (#468): "Local League 4 of 10" and "EPL scores 2 of
   * 10". The saved and all saved counts still take their place.
   */
  counts?: readonly { readonly label: string; readonly picked: number }[];
  className?: string;
}

const defaultCountLabel = (picked: number, total: number) =>
  `${String(picked)} of ${String(total)} picked`;
const defaultSavedLabel = (saved: number, total: number) =>
  `${String(saved)} of ${String(total)} saved`;
const defaultAllSavedLabel = (total: number) => `All ${String(total)} saved`;

/**
 * The bar under the My picks list (Penpot `match / submit-bar`). Picks save as they are made, so
 * there is no button: the bar shows the matchweek, when it locks and how saving is going, and
 * counts picks until the server holds them all.
 */
export function SubmitBar({
  title,
  detail,
  tone = 'default',
  picked,
  total,
  saved = 0,
  allSaved = false,
  locked = false,
  countLabel = defaultCountLabel,
  savedLabel = defaultSavedLabel,
  allSavedLabel = defaultAllSavedLabel,
  counts,
  className,
}: SubmitBarProps) {
  const done = !locked && allSaved && total > 0;
  const problem = !locked && !done && tone !== 'default';
  let count: string;
  if (done) count = allSavedLabel(total);
  else if (problem) count = savedLabel(Math.min(saved, total), total);
  else count = countLabel(Math.min(picked, total), total);
  const toneClass = problem ? styles[tone] : undefined;
  const lines = !done && !problem && counts !== undefined && counts.length > 1 ? counts : null;

  return (
    <div className={[styles.bar, className].filter(Boolean).join(' ')}>
      {/* The info column shrinks first, so the count lines keep their width. */}
      <div className={styles.info}>
        <p className={styles.title}>{title}</p>
        <p className={[styles.detail, toneClass].filter(Boolean).join(' ')}>{detail}</p>
      </div>
      {/* A live region, so screen readers hear the count go up as picks are made, and hear
          when they are all saved. */}
      <p
        className={[styles.count, done && styles.done, toneClass].filter(Boolean).join(' ')}
        role="status"
      >
        {done && <Icon name="check" size="sm" />}
        {lines === null
          ? count
          : lines.map((line) => (
              <span key={line.label} className={styles.line}>
                <span className={styles.lineLabel} dir="auto">
                  {line.label}
                </span>{' '}
                {String(Math.min(line.picked, total))} of {String(total)}
              </span>
            ))}
      </p>
    </div>
  );
}
