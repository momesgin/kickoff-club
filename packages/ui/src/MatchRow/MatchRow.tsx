'use client';

import { useId, useState } from 'react';

import { Badge } from '../Badge/Badge.tsx';
import { PickToggle } from '../PickToggle/PickToggle.tsx';
import { ScoreInput } from '../ScoreInput/ScoreInput.tsx';
import { ScoreStepper } from '../ScoreStepper/ScoreStepper.tsx';
import a11y from '../shared/a11y.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './MatchRow.module.css';

import type { PickToggleProps } from '../PickToggle/PickToggle.tsx';
import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';
import type { ReactNode } from 'react';

/** `open` can be picked; `locked` has kicked off; `postponed` won't be played on this date. */
export type MatchStatus = 'open' | 'locked' | 'postponed';

export interface MatchRowProps extends Omit<
  PickToggleProps,
  'locked' | 'aria-describedby' | 'middle'
> {
  status?: MatchStatus;
  /**
   * The typed score, shown as two boxes between the teams (#468). Leave it out for a row with
   * only the Home or Away pick.
   */
  score?: ScoreValue;
  onScoreChange?: (score: ScoreValue) => void;
  /**
   * Whether the row has the Home and Away pick. Without it, the row is the teams and the score
   * boxes alone, for a player who only types scores.
   */
  taps?: boolean;
  /** The line under the toggle, e.g. "Kicked off 15:00. Your pick is sealed." */
  note?: ReactNode;
  /** `warning` or `danger` for a note about a problem, e.g. a pick that isn't saved yet. */
  noteTone?: 'default' | 'warning' | 'danger';
  /** Override the badge text, for translations. Defaults to "Locked" / "Postponed". */
  statusLabel?: string;
  /** The hint on an empty score-only row, for translations. Defaults to "Tap to pick". */
  startHint?: string;
  /** Read before the team names on an empty row, for translations. Defaults to "Pick a score:". */
  startPrefix?: string;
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
 * One match on the My picks list (Penpot `match / match-row`): the pick toggle, the score boxes
 * between the teams (#468), or both, plus a status line once the match is locked or postponed.
 * Both lock the row; the status line describes it to screen readers.
 *
 * A row with only the score uses the plus and minus capsules (#481). While it has no score, the
 * whole row is one button: the first tap anywhere on it gives 0 : 0 and shows the buttons.
 */
export function MatchRow({
  status = 'open',
  note,
  noteTone = 'default',
  statusLabel,
  startHint = 'Tap to pick',
  startPrefix = 'Pick a score:',
  score,
  onScoreChange,
  taps = true,
  className,
  ...toggle
}: MatchRowProps) {
  const metaId = useId();
  const nameId = useId();
  const badge = status === 'open' ? undefined : badges[status];
  const hasMeta = badge !== undefined || note !== undefined;
  const locked = status !== 'open';
  const describedBy = hasMeta ? metaId : undefined;
  // Set by the first tap on an empty row, so the focus moves on to the plus button.
  const [started, setStarted] = useState(false);
  const boxes = score && (
    <ScoreInput
      homeName={toggle.home.name}
      awayName={toggle.away.name}
      value={score}
      onChange={onScoreChange}
      disabled={locked}
      aria-describedby={describedBy}
    />
  );
  const team = (side: 'home' | 'away', id?: string) => {
    const { name, colour, logo } = side === 'home' ? toggle.home : toggle.away;
    return (
      <span className={[styles.team, side === 'away' && styles.awayTeam].filter(Boolean).join(' ')}>
        <Shirt colour={colour} logo={logo} />
        <span className={styles.teamName} id={id} dir="auto">
          {name}
        </span>
      </span>
    );
  };

  const scoreOnly = (value: ScoreValue) => {
    const capsules = (isStatic: boolean) => (
      <ScoreStepper
        homeName={toggle.home.name}
        awayName={toggle.away.name}
        value={value}
        onChange={onScoreChange}
        disabled={locked}
        static={isStatic}
        focusOnStart={started}
        aria-describedby={describedBy}
      />
    );
    if (!locked && onScoreChange && value.home === null && value.away === null) {
      return (
        <button
          type="button"
          className={[styles.scoreOnly, styles.start].join(' ')}
          aria-labelledby={['prefix', 'home', 'v', 'away', 'hint']
            .map((part) => `${nameId}-${part}`)
            .join(' ')}
          aria-describedby={describedBy}
          onClick={() => {
            setStarted(true);
            onScoreChange({ home: 0, away: 0 });
          }}
        >
          {/* The name is the text on the row, so it matches what's seen: "Pick a score: Arsenal v
              Everton Tap to pick". The prefix and the "v" are for screen readers only. */}
          <span className={a11y.visuallyHidden} id={`${nameId}-prefix`}>
            {startPrefix}
          </span>
          {team('home', `${nameId}-home`)}
          <span className={a11y.visuallyHidden} id={`${nameId}-v`}>
            v
          </span>
          {capsules(true)}
          {team('away', `${nameId}-away`)}
          <span className={styles.hint} id={`${nameId}-hint`}>
            {startHint}
          </span>
        </button>
      );
    }
    return (
      <fieldset className={styles.scoreOnly} disabled={locked} aria-describedby={describedBy}>
        <legend className={a11y.visuallyHidden}>
          {toggle.legend ?? `${toggle.home.name} vs ${toggle.away.name}`}
        </legend>
        {team('home')}
        {capsules(false)}
        {team('away')}
      </fieldset>
    );
  };

  return (
    <div className={[styles.row, className].filter(Boolean).join(' ')}>
      {taps || !score ? (
        <PickToggle {...toggle} middle={boxes} locked={locked} aria-describedby={describedBy} />
      ) : (
        scoreOnly(score)
      )}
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
