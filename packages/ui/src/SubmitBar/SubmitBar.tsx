import { Icon } from '../Icon/Icon.tsx';
import styles from './SubmitBar.module.css';

import type { ReactNode } from 'react';

export interface SubmitBarProps {
  /** Usually the matchweek, e.g. "Matchweek 15". */
  title: ReactNode;
  /** The title's element: `h2` when the bar names the list under it, as on My picks. */
  titleAs?: 'p' | 'h2';
  /**
   * The line under the title: how saving is going, e.g. "Saved", "Saving…" or
   * "Locked at the deadline". My picks shows when picks lock in its own card above (#575).
   */
  detail: ReactNode;
  /** `warning` or `danger` when some picks aren't saved: colours the line, the count and the bar. */
  tone?: 'default' | 'warning' | 'danger';
  /** Picks made on this page or held by the server. The ones not saved yet show in the bar. */
  picked: number;
  total: number;
  /** How many picks the server holds: the count and the full part of the bar. */
  saved?: number;
  /** The server holds a pick for every match: the count turns into "All 10 saved". */
  allSaved?: boolean;
  /** The deadline has passed: picks not saved by then don't show in the bar. */
  locked?: boolean;
  /** Builds the count text, for translations. Defaults to "9 of 10 saved". */
  savedLabel?: (saved: number, total: number) => string;
  /** Builds the text once every pick is saved. Defaults to "All 10 saved". */
  allSavedLabel?: (total: number) => string;
  className?: string;
}

const defaultSavedLabel = (saved: number, total: number) =>
  `${String(saved)} of ${String(total)} saved`;
const defaultAllSavedLabel = (total: number) => `All ${String(total)} saved`;

/**
 * The saved picks tracker at the top of My picks (Penpot `match / submit-bar`). Picks save as
 * they are made, so there is no button: the bar shows the matchweek and how saving is going,
 * counts saved picks, and fills one part per match as they save.
 */
export function SubmitBar({
  title,
  titleAs: Title = 'p',
  detail,
  tone = 'default',
  picked,
  total,
  saved = 0,
  allSaved = false,
  locked = false,
  savedLabel = defaultSavedLabel,
  allSavedLabel = defaultAllSavedLabel,
  className,
}: SubmitBarProps) {
  const done = !locked && allSaved && total > 0;
  const problem = !locked && !done && tone !== 'default';
  const savedCount = Math.min(saved, total);
  const pending = locked ? 0 : Math.max(0, Math.min(picked, total) - savedCount);
  const count = done ? allSavedLabel(total) : savedLabel(savedCount, total);
  const toneClass = problem ? styles[tone] : undefined;

  return (
    <div className={[styles.bar, className].filter(Boolean).join(' ')}>
      <div className={styles.top}>
        {/* The info column shrinks first, so the count keeps its width. */}
        <div className={styles.info}>
          <Title className={styles.title}>{title}</Title>
          <p className={[styles.detail, toneClass].filter(Boolean).join(' ')}>{detail}</p>
        </div>
        {/* A live region, so screen readers hear the count go up as picks save, and hear when
            they are all saved. */}
        <p
          className={[styles.count, done && styles.done, toneClass].filter(Boolean).join(' ')}
          role="status"
        >
          {done && (
            <span className={styles.checkCircle}>
              <Icon name="check" size="sm" />
            </span>
          )}
          {count}
        </p>
      </div>
      {/* One part per match: saved ones full, ones still saving faint. The count above says the
          same, so screen readers skip it. */}
      {total > 0 && (
        <div className={styles.progress} aria-hidden="true">
          {Array.from({ length: total }, (_, i) => {
            let part = styles.todo;
            if (i < savedCount) part = styles.saved;
            else if (i < savedCount + pending)
              part = [styles.pending, toneClass].filter(Boolean).join(' ');
            return <span key={i} className={part} />;
          })}
        </div>
      )}
    </div>
  );
}
