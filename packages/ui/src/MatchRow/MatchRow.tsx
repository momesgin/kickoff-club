'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { Badge } from '../Badge/Badge.tsx';
import { PickToggle } from '../PickToggle/PickToggle.tsx';
import { ScoreInput } from '../ScoreInput/ScoreInput.tsx';
import { ScoreStepper } from '../ScoreStepper/ScoreStepper.tsx';
import a11y from '../shared/a11y.module.css';
import { kitOutline } from '../Shirt/kit-contrast.ts';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './MatchRow.module.css';

import type { PickToggleProps } from '../PickToggle/PickToggle.tsx';
import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';
import type { CSSProperties, ReactNode } from 'react';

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
  /**
   * Takes the pick back (#484). A score-only row with a score then shows a "Clear" button in its
   * bottom corner; pressing it calls this, and the row goes back to its empty state.
   */
  onClear?: () => void;
  /** The Clear button's text, for translations. Defaults to "Clear". */
  clearText?: string;
  /** The Clear button's full name, for translations. Defaults to "Clear pick: Arsenal v Everton". */
  clearLabel?: string;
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
  onClear,
  clearText = 'Clear',
  clearLabel,
  score,
  onScoreChange,
  taps = true,
  className,
  ...toggle
}: MatchRowProps) {
  const metaId = useId();
  const badge = status === 'open' ? undefined : badges[status];
  const hasMeta = badge !== undefined || note !== undefined;
  const locked = status !== 'open';
  const describedBy = hasMeta ? metaId : undefined;
  // Set by the first tap on an empty row, so the focus moves on to the plus button.
  const [started, setStarted] = useState(false);
  // Set by the Clear button, so the focus lands on the empty row that replaces the buttons.
  const [cleared, setCleared] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const empty = score?.home === null && score.away === null;
  useEffect(() => {
    if (cleared && empty) startRef.current?.focus();
  }, [cleared, empty]);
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
  const team = (side: 'home' | 'away') => {
    const { name, colour, logo } = side === 'home' ? toggle.home : toggle.away;
    return (
      <span className={[styles.team, side === 'away' && styles.awayTeam].filter(Boolean).join(' ')}>
        <Shirt colour={colour} logo={logo} />
        <span className={styles.teamName} dir="auto">
          {name}
        </span>
      </span>
    );
  };

  // The raised card glows faintly in each team's kit colour on its side (#482), except where the
  // colour would only darken or grey the card (very dark kits in dark, white kits in light).
  const homeKit = kitOutline(toggle.home.colour);
  const awayKit = kitOutline(toggle.away.colour);
  const card = {
    className: [
      styles.scoreOnly,
      homeKit.light && styles.noHomeGlowOnLight,
      homeKit.dark && styles.noHomeGlowOnDark,
      awayKit.light && styles.noAwayGlowOnLight,
      awayKit.dark && styles.noAwayGlowOnDark,
    ]
      .filter(Boolean)
      .join(' '),
    style: { '--kit-home': toggle.home.colour, '--kit-away': toggle.away.colour } as CSSProperties,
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
          ref={startRef}
          type="button"
          className={[card.className, styles.start].join(' ')}
          style={card.style}
          aria-describedby={describedBy}
          onClick={() => {
            setStarted(true);
            setCleared(false);
            onScoreChange({ home: 0, away: 0 });
          }}
        >
          {/* The button's name comes from its text, "Pick a score: Arsenal Everton Tap to pick", so
              it always holds what's seen. The prefix is for screen readers only. */}
          <span className={a11y.visuallyHidden}>{startPrefix}</span>
          {team('home')}
          {capsules(true)}
          {team('away')}
          <span className={styles.hint}>{startHint}</span>
        </button>
      );
    }
    return (
      <fieldset
        className={card.className}
        style={card.style}
        disabled={locked}
        aria-describedby={describedBy}
      >
        <legend className={a11y.visuallyHidden}>
          {toggle.legend ?? `${toggle.home.name} vs ${toggle.away.name}`}
        </legend>
        {team('home')}
        {capsules(false)}
        {team('away')}
        {!locked && onClear && (
          <button
            type="button"
            className={styles.clear}
            aria-label={clearLabel ?? `Clear pick: ${toggle.home.name} v ${toggle.away.name}`}
            onClick={() => {
              setStarted(false);
              setCleared(true);
              onClear();
            }}
          >
            {clearText}
          </button>
        )}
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
