'use client';

import { useEffect, useRef, useState } from 'react';

import { readGoals } from '../ScoreInput/ScoreInput.tsx';
import a11y from '../shared/a11y.module.css';
import styles from './ScoreStepper.module.css';

import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';

export interface ScoreStepperProps {
  /** Team names, for the labels: "Brentford goals". */
  homeName: string;
  awayName: string;
  value: ScoreValue;
  onChange?: (value: ScoreValue) => void;
  /** After kickoff: the score shows but can't change, and the buttons go away. */
  disabled?: boolean;
  /**
   * Draws the capsules with no buttons or inputs, e.g. inside the button that starts a pick. An
   * empty score always shows this way.
   */
  static?: boolean;
  /** Puts the focus on the home plus button when the buttons appear, e.g. right after 0 : 0. */
  focusOnStart?: boolean;
  /**
   * Grows the capsules open from the empty size, rolls the numbers in and fades the buttons in,
   * e.g. right after 0 : 0.
   */
  opening?: boolean;
  /**
   * Draws a picked score's capsules with the pick colour border. Off, they get the plain thin
   * border, e.g. on a card that isn't in use.
   */
  highlighted?: boolean;
  /**
   * Plays the opening in reverse, e.g. after Clear: the buttons fade out, the dashes roll back in
   * and the capsules shrink to the empty size. `onClosed` runs when it ends.
   */
  closing?: boolean;
  onClosed?: () => void;
  /** The most goals one side takes. */
  max?: number;
  /** Builds a number's label, for translations. Defaults to "Brentford goals". */
  goalsLabel?: (team: string) => string;
  /** Builds a button's label, for translations. Defaults to "Brentford goals, increase". */
  stepLabel?: (team: string, step: 'increase' | 'decrease') => string;
  'aria-describedby'?: string;
  className?: string;
}

const defaultGoalsLabel = (team: string) => `${team} goals`;
const defaultStepLabel = (team: string, step: 'increase' | 'decrease') => `${team} goals, ${step}`;

/**
 * The score of one match as two tall capsules (Penpot `match / score-stepper`, #481): a plus
 * button on top, the number in the middle and a minus button below, home on the left and away on
 * the right, also on right-to-left pages. The number is still a text box, so it can be typed.
 * An empty score shows short capsules with a dash and no buttons: the match row starts the pick.
 */
export function ScoreStepper({
  homeName,
  awayName,
  value,
  onChange,
  disabled = false,
  static: isStatic = false,
  focusOnStart = false,
  opening = false,
  highlighted = true,
  closing = false,
  onClosed,
  max = 20,
  goalsLabel = defaultGoalsLabel,
  stepLabel = defaultStepLabel,
  'aria-describedby': describedBy,
  className,
}: ScoreStepperProps) {
  const empty = value.home === null && value.away === null;
  const withButtons = !empty && !disabled && !isStatic;
  const homePlusRef = useRef<HTMLButtonElement>(null);
  // Read out after a button press, so screen reader users hear the new score.
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (focusOnStart && withButtons) homePlusRef.current?.focus();
  }, [focusOnStart, withButtons]);

  const step = (side: 'home' | 'away', by: 1 | -1) => {
    const goals = Math.min(max, Math.max(0, (value[side] ?? 0) + by));
    // A half-typed score counts its empty side as 0 once a button is pressed.
    const next = { home: value.home ?? 0, away: value.away ?? 0, [side]: goals };
    onChange?.(next);
    setAnnouncement(`${homeName} ${String(next.home)}, ${awayName} ${String(next.away)}`);
  };

  const capsule = (side: 'home' | 'away') => {
    const team = side === 'home' ? homeName : awayName;
    const goals = value[side];
    // An empty side draws its dash in CSS, so the dash isn't text: inside the button that starts a
    // pick, the button's name then matches the words seen on it.
    const shown = goals === null ? '' : String(goals);
    if (!withButtons) {
      return (
        <span className={[styles.capsule, empty && styles.empty].filter(Boolean).join(' ')}>
          <span className={styles.number} aria-hidden="true">
            {shown}
          </span>
          {!isStatic && !empty && (
            <span className={a11y.visuallyHidden}>{`${goalsLabel(team)}: ${shown || '–'}`}</span>
          )}
        </span>
      );
    }
    return (
      <span
        className={[
          styles.capsule,
          styles.picked,
          !highlighted && styles.quiet,
          closing ? styles.closing : opening && styles.opening,
        ]
          .filter(Boolean)
          .join(' ')}
        onAnimationEnd={
          side === 'home' && closing
            ? (event) => {
                // The parts' animations end here too, so only the capsule's own shrink counts.
                if (event.target === event.currentTarget) onClosed?.();
              }
            : undefined
        }
      >
        {(opening || closing) && <span className={styles.dash} aria-hidden="true" />}
        <button
          ref={side === 'home' ? homePlusRef : undefined}
          type="button"
          className={styles.step}
          aria-label={stepLabel(team, 'increase')}
          aria-describedby={describedBy}
          disabled={(goals ?? 0) >= max}
          onClick={() => {
            step(side, 1);
          }}
        >
          <span className={styles.plus} aria-hidden="true" />
        </button>
        <input
          className={styles.input}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          aria-label={goalsLabel(team)}
          aria-describedby={describedBy}
          placeholder="–"
          value={goals === null ? '' : String(goals)}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onChange={(event) => {
            const typed = readGoals(event.currentTarget.value, max);
            if (typed === undefined) return;
            onChange?.({ ...value, [side]: typed });
          }}
        />
        <button
          type="button"
          className={styles.step}
          aria-label={stepLabel(team, 'decrease')}
          aria-describedby={describedBy}
          disabled={(goals ?? 0) <= 0}
          onClick={() => {
            step(side, -1);
          }}
        >
          <span className={styles.minus} aria-hidden="true" />
        </button>
      </span>
    );
  };

  return (
    <span className={[styles.score, className].filter(Boolean).join(' ')} dir="ltr">
      {capsule('home')}
      <span className={styles.colon} aria-hidden="true" />
      {capsule('away')}
      {withButtons && (
        <span className={a11y.visuallyHidden} aria-live="polite">
          {announcement}
        </span>
      )}
    </span>
  );
}
