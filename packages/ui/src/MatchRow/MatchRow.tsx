'use client';

import { useId } from 'react';

import { Badge } from '../Badge/Badge.tsx';
import { PickToggle } from '../PickToggle/PickToggle.tsx';
import styles from './MatchRow.module.css';

import type { PickToggleProps } from '../PickToggle/PickToggle.tsx';
import type { ReactNode } from 'react';

/** `open` can be picked; `locked` has kicked off; `postponed` won't be played on this date. */
export type MatchStatus = 'open' | 'locked' | 'postponed';

export interface MatchRowProps extends Omit<PickToggleProps, 'locked' | 'aria-describedby'> {
  status?: MatchStatus;
  /** The line under the toggle, e.g. "Kicked off 15:00. Your pick is sealed." */
  note?: ReactNode;
  /** `warning` or `danger` for a note about a problem, e.g. a pick that isn't saved yet. */
  noteTone?: 'default' | 'warning' | 'danger';
  /** Override the badge text, for translations. Defaults to "Locked" / "Postponed". */
  statusLabel?: string;
}

const noteTones = {
  default: undefined,
  warning: styles.noteWarning,
  danger: styles.noteDanger,
} as const;

const badges = {
  locked: { kind: 'neutral', label: 'Locked' },
  postponed: { kind: 'warning', label: 'Postponed' },
} as const;

/**
 * One match on the My picks list (Penpot `match / match-row`): the pick toggle, plus a status line
 * once the match is locked or postponed. Both lock the toggle; the status line describes it to
 * screen readers.
 */
export function MatchRow({
  status = 'open',
  note,
  noteTone = 'default',
  statusLabel,
  className,
  ...toggle
}: MatchRowProps) {
  const metaId = useId();
  const badge = status === 'open' ? undefined : badges[status];
  const hasMeta = badge !== undefined || note !== undefined;

  return (
    <div className={[styles.row, className].filter(Boolean).join(' ')}>
      <PickToggle
        {...toggle}
        locked={status !== 'open'}
        aria-describedby={hasMeta ? metaId : undefined}
      />
      {hasMeta && (
        <p className={styles.meta} id={metaId}>
          {badge !== undefined && <Badge kind={badge.kind}>{statusLabel ?? badge.label}</Badge>}
          {note !== undefined && (
            <span className={[styles.note, noteTones[noteTone]].filter(Boolean).join(' ')}>
              {note}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
