'use client';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { PickToggle } from '../PickToggle/PickToggle.tsx';
import { ScoreInput } from '../ScoreInput/ScoreInput.tsx';
import { ScoreStepper } from '../ScoreStepper/ScoreStepper.tsx';
import a11y from '../shared/a11y.module.css';
import { kitGlowStyle } from '../shared/kit-glow.ts';
import { KitLogos } from '../shared/kit-logos.tsx';
import raised from '../shared/raised-card.module.css';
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
  /** Read before the team names on an empty row, for translations. Defaults to "Pick a score:". */
  startPrefix?: string;
  /**
   * Covers an empty score-only row with frosted glass and shows this text on it, e.g. "Picked on
   * another device" (#619). The first tap only takes the glass off; the next one starts a score.
   */
  cover?: string | undefined;
  /** The hint on the glass, for translations. Defaults to "Tap to change". */
  coverHint?: string;
  /** The hint once the glass is off, for translations. */
  uncoveredHint?: string;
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

const closeFallbackMs = 600;

const prefersReducedMotion = () =>
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
 * whole row is one button: the first tap anywhere on it gives 0 : 0 and shows the buttons. With
 * `cover`, it first has glass over it, so one tap can't replace a pick this device can't show.
 */
export function MatchRow({
  status = 'open',
  note,
  noteTone = 'default',
  statusLabel,
  startPrefix = 'Pick a score:',
  cover,
  coverHint = 'Tap to change',
  uncoveredHint = 'Tap to pick. Your saved pick counts until then.',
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
  // Set by a tap on an empty row with no hint, for its opening animation.
  const [openedPlain, setOpenedPlain] = useState(false);
  // The hint on an uncovered row, kept while it folds away after the first tap.
  const [leavingHint, setLeavingHint] = useState<string>();
  // Set by a tap on the glass.
  const [uncovered, setUncovered] = useState(false);
  // Set by the Clear button, so the focus lands on the empty row that replaces the buttons.
  const [cleared, setCleared] = useState(false);
  // Set by the Clear button while the card closes; the pick goes when the animation ends.
  const [closing, setClosing] = useState(false);
  // The card in use, whose capsules get the pick colour border.
  const [active, setActive] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLFieldSetElement>(null);
  const empty = score?.home === null && score.away === null;
  useEffect(() => {
    if (cleared && empty) startRef.current?.focus();
  }, [cleared, empty]);

  const finishClear = () => {
    setClosing(false);
    setActive(false);
    setCleared(true);
    onClear?.();
  };
  // If the animation never ends, e.g. on a hidden page, the pick still goes.
  const closeAnyway = useEffectEvent(finishClear);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(closeAnyway, closeFallbackMs);
    return () => {
      clearTimeout(timer);
    };
  }, [closing]);

  // The lime border around the capsules shows only on the card in use: a tap or focus on the card
  // turns it on, a tap or focus anywhere else on the page turns it off. A tap is a click, not a
  // pointerdown, because a finger that scrolls the page also starts with a pointerdown.
  const hasCard = score !== undefined && !empty && !taps;
  useEffect(() => {
    const card = cardRef.current;
    if (!hasCard || !card) return;
    const inside = (target: EventTarget | null) => target instanceof Node && card.contains(target);
    const markInUse = () => {
      setActive(true);
    };
    // Focus landing elsewhere, not focus leaving the card: a button that turns disabled, like
    // minus at 0, loses the focus to nothing while the card is still in use.
    const focusElsewhere = (event: FocusEvent) => {
      if (!inside(event.target)) setActive(false);
    };
    const tapAnywhere = (event: PointerEvent) => {
      if (!inside(event.target)) setActive(false);
    };
    card.addEventListener('click', markInUse);
    card.addEventListener('focusin', markInUse);
    document.addEventListener('focusin', focusElsewhere);
    document.addEventListener('pointerdown', tapAnywhere);
    return () => {
      card.removeEventListener('click', markInUse);
      card.removeEventListener('focusin', markInUse);
      document.removeEventListener('focusin', focusElsewhere);
      document.removeEventListener('pointerdown', tapAnywhere);
    };
  }, [hasCard]);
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
        <Shirt className={styles.teamLogo} colour={colour} logo={logo} />
        <span className={styles.teamName} dir="auto">
          {name}
        </span>
      </span>
    );
  };

  // The raised card glows faintly in each team's kit colour on its side (#482, #501).
  const card = {
    className: [styles.scoreOnly, raised.raisedCard, raised.kitGlow].join(' '),
    style: kitGlowStyle(toggle.home.colour, toggle.away.colour),
  };
  // Teams with an uploaded logo also show it big and faded behind their side (#552).
  const logos = <KitLogos home={toggle.home.logo} away={toggle.away.logo} />;

  // Only a row whose glass came off says what a tap does, and that the saved pick still counts.
  const hint = cover === undefined ? undefined : uncoveredHint;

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
        opening={started}
        highlighted={active}
        closing={closing}
        onClosed={finishClear}
        aria-describedby={describedBy}
      />
    );
    if (!locked && onScoreChange && value.home === null && value.away === null) {
      if (cover !== undefined && !uncovered) {
        const glassTeam = ({ name, colour, logo }: PickToggleProps['home'], side: string) => (
          <span
            className={[styles.glassTeam, side === 'away' && styles.awayTeam]
              .filter(Boolean)
              .join(' ')}
          >
            <Shirt className={styles.glassLogo} colour={colour} logo={logo} />
            <span className={styles.teamName} dir="auto">
              {name}
            </span>
          </span>
        );
        return (
          <button
            key="start"
            type="button"
            className={[card.className, styles.start, styles.covered].join(' ')}
            style={card.style}
            aria-describedby={describedBy}
            onClick={() => {
              setUncovered(true);
            }}
          >
            {/* The empty card, blurred. It also keeps the covered card as tall as an empty one. */}
            <span className={[styles.scoreOnly, styles.behindGlass].join(' ')} aria-hidden="true">
              {logos}
              {team('home')}
              {capsules(true)}
              {team('away')}
              <span className={styles.hint}>{uncoveredHint}</span>
            </span>
            <span className={styles.glass}>
              <span className={styles.glassTeams}>
                {glassTeam(toggle.home, 'home')} <span>v</span> {glassTeam(toggle.away, 'away')}
              </span>{' '}
              <span className={styles.coverText}>
                <Icon name="lock" size="sm" />
                {cover}
              </span>{' '}
              <span>{coverHint}</span>
            </span>
          </button>
        );
      }
      return (
        <button
          key="start"
          ref={startRef}
          type="button"
          className={[card.className, styles.start, hint === undefined && styles.short]
            .filter(Boolean)
            .join(' ')}
          style={card.style}
          aria-describedby={describedBy}
          onClick={() => {
            setStarted(true);
            if (!prefersReducedMotion()) {
              setLeavingHint(hint);
              setOpenedPlain(hint === undefined);
            }
            setActive(true);
            setCleared(false);
            onScoreChange({ home: 0, away: 0 });
          }}
        >
          {/* The button's name comes from its text, "Pick a score: Arsenal Everton", so it
              always holds what's seen. The prefix is for screen readers only. */}
          <span className={a11y.visuallyHidden}>{startPrefix}</span>
          {logos}
          {team('home')}
          {capsules(true)}
          {team('away')}
          {hint !== undefined && (
            <span className={[styles.hint, styles.hintStrong].join(' ')}>{hint}</span>
          )}
        </button>
      );
    }
    return (
      <fieldset
        ref={cardRef}
        className={[
          card.className,
          locked && styles.short,
          closing && (hint === undefined ? styles.closingPlain : styles.closingCard),
          !closing && leavingHint !== undefined && styles.openingCard,
          !closing && openedPlain && styles.openingPlain,
        ]
          .filter(Boolean)
          .join(' ')}
        style={card.style}
        disabled={locked}
        aria-describedby={describedBy}
      >
        <legend className={a11y.visuallyHidden}>
          {toggle.legend ?? `${toggle.home.name} vs ${toggle.away.name}`}
        </legend>
        {logos}
        {team('home')}
        {capsules(false)}
        {team('away')}
        {leavingHint !== undefined && !closing && (
          <span
            className={[styles.hint, styles.hintOut].join(' ')}
            aria-hidden="true"
            onAnimationEnd={(event) => {
              // The text's fade ends here too, so only the row's own fold counts.
              if (event.target === event.currentTarget) setLeavingHint(undefined);
            }}
          >
            <span>{leavingHint}</span>
          </span>
        )}
        {closing && hint !== undefined && (
          <span className={[styles.hint, styles.hintIn].join(' ')} aria-hidden="true">
            <span>{hint}</span>
          </span>
        )}
        {!locked && onClear && (
          <button
            type="button"
            className={styles.clear}
            aria-label={clearLabel ?? `Clear pick: ${toggle.home.name} v ${toggle.away.name}`}
            onClick={() => {
              setStarted(false);
              setLeavingHint(undefined);
              setOpenedPlain(false);
              if (prefersReducedMotion()) finishClear();
              else setClosing(true);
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
