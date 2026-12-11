import { Button } from '../Button/Button.tsx';
import styles from './SubmitBar.module.css';

import type { ReactNode } from 'react';

export interface SubmitBarProps {
  /** Usually the matchweek, e.g. "Matchweek 15". */
  title: ReactNode;
  /** When picks lock, e.g. "Locks in 1d 16h", or "Locked at 15:00" once passed. */
  deadline: ReactNode;
  picked: number;
  total: number;
  /** The deadline has passed: the count stays, the submit button never appears. */
  locked?: boolean;
  /** Show the button as busy while the picks are being saved. */
  submitting?: boolean;
  onSubmit?: () => void;
  submitLabel?: string;
  /** Show the button but turn it off, e.g. "Update picks" before any pick has changed. */
  submitDisabled?: boolean;
  /** Builds the count text, for translations. Defaults to "6 of 10 picked". */
  countLabel?: (picked: number, total: number) => string;
  className?: string;
}

const defaultCountLabel = (picked: number, total: number) =>
  `${String(picked)} of ${String(total)} picked`;

/**
 * The bar under the My picks list (Penpot `match / submit-bar`). It counts picks until every match
 * has one, then turns into the Submit button. The button is `type="submit"`, so inside a form it
 * submits it.
 */
export function SubmitBar({
  title,
  deadline,
  picked,
  total,
  locked = false,
  submitting = false,
  onSubmit,
  submitLabel = 'Submit picks',
  submitDisabled = false,
  countLabel = defaultCountLabel,
  className,
}: SubmitBarProps) {
  const ready = !locked && total > 0 && picked >= total;

  return (
    <div className={[styles.bar, className].filter(Boolean).join(' ')}>
      <div className={styles.info}>
        <p className={styles.title}>{title}</p>
        <p className={styles.deadline}>{deadline}</p>
      </div>
      {ready ? (
        <Button
          className={styles.submit}
          kind="primary"
          type="submit"
          loading={submitting}
          disabled={submitDisabled && !submitting}
          onClick={onSubmit}
        >
          {submitLabel}
        </Button>
      ) : (
        // A live region, so screen readers hear the count go up as picks are made.
        <p className={styles.count} role="status">
          {countLabel(Math.min(picked, total), total)}
        </p>
      )}
    </div>
  );
}
