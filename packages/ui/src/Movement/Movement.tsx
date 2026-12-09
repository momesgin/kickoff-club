import a11y from '../shared/a11y.module.css';
import styles from './Movement.module.css';

export interface MovementProps {
  /** Places moved since last matchweek: positive is up, negative down, 0 no change. */
  change: number;
  className?: string;
}

/**
 * Rank movement next to a table position (Penpot `table / movement`): ▲2 green, ▼1 red, or a dash.
 * The arrows are hidden from screen readers, which hear "up 2 places" instead.
 */
export function Movement({ change, className }: MovementProps) {
  const places = Math.abs(change);
  const kind = change > 0 ? 'up' : change < 0 ? 'down' : 'same';
  const shown = kind === 'up' ? `▲${String(places)}` : kind === 'down' ? `▼${String(places)}` : '–';
  const spoken =
    kind === 'same'
      ? 'no change'
      : `${kind} ${String(places)} ${places === 1 ? 'place' : 'places'}`;

  return (
    <span className={[styles.movement, styles[kind], className].filter(Boolean).join(' ')}>
      <span aria-hidden="true">{shown}</span>
      <span className={a11y.visuallyHidden}>{spoken}</span>
    </span>
  );
}
