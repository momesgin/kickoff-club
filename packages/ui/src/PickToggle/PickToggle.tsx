'use client';

import { useId, useState } from 'react';

import { CheckBadge } from '../CheckBadge/CheckBadge.tsx';
import a11y from '../shared/a11y.module.css';
import motion from '../shared/motion.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './PickToggle.module.css';

import type { ReactNode } from 'react';

export type Pick = 'home' | 'draw' | 'away';

export interface PickTeam {
  /** Short display name from the fixtures data, e.g. "Man Utd". */
  name: string;
  /** Kit colour as `#rrggbb`. */
  colour: string;
  /** The pool's logo for this team, shown in place of the shirt (#211). */
  logo?: string;
}

export interface PickToggleProps {
  home: PickTeam;
  away: PickTeam;
  /** `home-draw-away` adds a Draw option in the middle, for competitions that score draws. */
  format?: 'home-away' | 'home-draw-away';
  /** Controlled pick; `null` means none yet. Use `defaultValue` to let the toggle keep state. */
  value?: Pick | null;
  defaultValue?: Pick;
  onChange?: (pick: Pick) => void;
  /** After kickoff: the pick shows but can't change. */
  locked?: boolean;
  /** What the group is called for screen readers. Defaults to "Home vs Away". */
  legend?: string;
  drawLabel?: string;
  /**
   * Something between the two teams in place of "VS", such as the boxes for a typed score
   * (#468). It isn't part of the pick, so tapping it picks nothing. Not with `home-draw-away`.
   */
  middle?: ReactNode;
  /** Ids of elements that describe the match, e.g. a "Postponed" note under it. */
  'aria-describedby'?: string;
  /** Form field name. Generated when left out. */
  name?: string;
  className?: string;
}

/**
 * Pick the winner of one match (Penpot `match / pick-toggle`). A group of real radio buttons, so
 * arrow keys, forms and screen readers work natively; the picked box is one "thumb" that slides
 * between them. Each option has a circle on its outer side so it reads as tappable; picking fills
 * it with a tick. The first pick in a match bounces in; later changes slide. Home is always on the
 * left, also on right-to-left pages.
 */
export function PickToggle({
  home,
  away,
  format = 'home-away',
  value,
  defaultValue,
  onChange,
  locked = false,
  legend,
  drawLabel = 'Draw',
  name,
  middle,
  className,
  'aria-describedby': describedBy,
}: PickToggleProps) {
  const generatedNameId = useId();
  const [ownPick, setOwnPick] = useState<Pick | null>(defaultValue ?? null);
  // True while the first pick in this match bounces in. Changing a pick slides as before.
  const [firstPick, setFirstPick] = useState(false);
  // The option the user just picked: its circle pops and the tick draws in. Saved picks don't.
  const [popped, setPopped] = useState<Pick | null>(null);
  const pick = value === undefined ? ownPick : value;
  const withDraw = format === 'home-draw-away';
  const withMiddle = !withDraw && middle !== undefined;

  const radio = (option: Pick) => (
    <input
      className={a11y.visuallyHidden}
      type="radio"
      name={name ?? generatedNameId}
      value={option}
      checked={pick === option}
      onChange={() => {
        setFirstPick(pick === null);
        setPopped(option);
        setOwnPick(option);
        onChange?.(option);
      }}
    />
  );
  const circle = (option: Pick) => (
    <span
      className={[styles.circle, popped === option && styles.pop].filter(Boolean).join(' ')}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        // The glow on ::after ends last.
        if (event.pseudoElement === '::after') setPopped(null);
      }}
    >
      <CheckBadge className={styles.check} />
    </span>
  );
  const shirt = (side: 'home' | 'away') => {
    const team = side === 'home' ? home : away;
    return <Shirt colour={team.colour} logo={team.logo} on={pick === side ? 'picked' : 'card'} />;
  };

  return (
    <fieldset
      className={[
        styles.toggle,
        motion.settle,
        withDraw && styles.withDraw,
        withMiddle && styles.withMiddle,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={locked}
      aria-describedby={describedBy}
    >
      <legend className={a11y.visuallyHidden}>{legend ?? `${home.name} vs ${away.name}`}</legend>
      <div className={styles.track}>
        <span
          className={[styles.thumb, firstPick && styles.firstPick].filter(Boolean).join(' ')}
          aria-hidden="true"
          onAnimationEnd={() => {
            setFirstPick(false);
          }}
        />
        <label className={[styles.option, styles.home].join(' ')}>
          {radio('home')}
          {circle('home')}
          {shirt('home')}
          <span className={styles.team} dir="auto">
            {home.name}
          </span>
        </label>
        {withDraw && (
          <label className={[styles.option, styles.draw].join(' ')}>
            {radio('draw')}
            {circle('draw')}
            <span className={styles.drawLabel}>{drawLabel}</span>
          </label>
        )}
        {withMiddle && <div className={styles.middle}>{middle}</div>}
        <label className={[styles.option, styles.away].join(' ')}>
          {radio('away')}
          <span className={styles.team} dir="auto">
            {away.name}
          </span>
          {shirt('away')}
          {circle('away')}
        </label>
        {!withDraw && !withMiddle && (
          <span className={styles.vs} aria-hidden="true">
            VS
          </span>
        )}
      </div>
    </fieldset>
  );
}
