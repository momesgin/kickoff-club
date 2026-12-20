'use client';

import { useRef } from 'react';

import styles from './ScoreInput.module.css';

/** A typed score. Either side is `null` until the player types it. */
export interface ScoreValue {
  readonly home: number | null;
  readonly away: number | null;
}

export interface ScoreInputProps {
  /** Team names, for the boxes' labels: "Brentford goals". */
  homeName: string;
  awayName: string;
  value: ScoreValue;
  onChange?: (value: ScoreValue) => void;
  /** After kickoff: the score shows but can't change. */
  disabled?: boolean;
  /** The most goals one box takes. */
  max?: number;
  /** Builds a box's label, for translations. Defaults to "Brentford goals". */
  goalsLabel?: (team: string) => string;
  'aria-describedby'?: string;
  className?: string;
}

const defaultGoalsLabel = (team: string) => `${team} goals`;

/**
 * Reads what was typed into one box: whole numbers from 0 to `max`, digits only. Returns `null`
 * for an empty box, and `undefined` when the text can't be a goal count, so the box keeps its
 * value.
 */
export const readGoals = (text: string, max: number): number | null | undefined => {
  const digits = text.replace(/\D/gu, '');
  if (digits === '') return text.trim() === '' ? null : undefined;
  const goals = Number(digits);
  return goals <= max ? goals : undefined;
};

/**
 * The score of one match (Penpot `match / score-input`): two small boxes, home on the left, away
 * on the right, with a colon between. Each is a real text input with the number keyboard. Once
 * the home box can't take another digit, typing moves on to the away box.
 */
export function ScoreInput({
  homeName,
  awayName,
  value,
  onChange,
  disabled = false,
  max = 20,
  goalsLabel = defaultGoalsLabel,
  'aria-describedby': describedBy,
  className,
}: ScoreInputProps) {
  const awayRef = useRef<HTMLInputElement>(null);

  const box = (side: 'home' | 'away') => (
    <input
      ref={side === 'away' ? awayRef : undefined}
      className={styles.box}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      enterKeyHint={side === 'home' ? 'next' : 'done'}
      aria-label={goalsLabel(side === 'home' ? homeName : awayName)}
      aria-describedby={describedBy}
      placeholder="–"
      disabled={disabled}
      value={value[side] === null ? '' : String(value[side])}
      onFocus={(event) => {
        event.currentTarget.select();
      }}
      onChange={(event) => {
        const goals = readGoals(event.currentTarget.value, max);
        if (goals === undefined) return;
        onChange?.({ ...value, [side]: goals });
        // No goal count starts with this many digits, so the home box is done.
        if (side === 'home' && goals !== null && goals * 10 > max) awayRef.current?.focus();
      }}
    />
  );

  return (
    <span className={[styles.score, className].filter(Boolean).join(' ')} dir="ltr">
      {box('home')}
      <span className={styles.colon} aria-hidden="true">
        :
      </span>
      {box('away')}
    </span>
  );
}
