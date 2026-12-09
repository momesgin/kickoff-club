import { kitOutline } from '../Shirt/kit-contrast.ts';
import { countTone, splitColours } from './split-colours.ts';
import styles from './SplitBar.module.css';

import type { SplitTeam } from './split-colours.ts';
import type { CSSProperties } from 'react';

export interface SplitBarProps {
  home: SplitTeam;
  away: SplitTeam;
  homeCount: number;
  awayCount: number;
  /** Only for competitions that score draws; shown in the middle in a neutral colour. */
  drawCount?: number;
  /**
   * Read out instead of the bar, e.g. "7 backed Arsenal, 3 Chelsea". Leave it out when the same
   * sentence is shown next to the bar: then the bar is hidden from screen readers.
   */
  label?: string;
  className?: string;
}

/**
 * How the pool split its picks (Penpot `results / split-bar`), each side in its team's kit
 * colour and sized by its count. Lime is never used here: it means "your pick", not a winner.
 */
export function SplitBar({
  home,
  away,
  homeCount,
  awayCount,
  drawCount = 0,
  label,
  className,
}: SplitBarProps) {
  const fills = splitColours(home, away);
  const a11y = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  const total = homeCount + awayCount + drawCount;

  const kit = (count: number, fill: string | undefined, side: string) => {
    if (count <= 0) return null;
    if (fill === undefined) {
      return (
        <span
          className={[styles.segment, styles.neutral, styles[side]].join(' ')}
          style={{ flexGrow: count }}
        >
          {count}
        </span>
      );
    }
    const outline = kitOutline(fill);
    const classes = [
      styles.segment,
      styles[side],
      countTone(fill) === 'light' ? styles.lightCount : styles.darkCount,
      outline.light && styles.outlineOnLight,
      outline.dark && styles.outlineOnDark,
    ];
    return (
      <span
        className={classes.filter(Boolean).join(' ')}
        style={{ '--kit-colour': fill, flexGrow: count } as CSSProperties}
      >
        {count}
      </span>
    );
  };

  return (
    <div className={[styles.bar, className].filter(Boolean).join(' ')} {...a11y}>
      {total === 0 ? (
        <span className={[styles.segment, styles.empty].join(' ')} />
      ) : (
        <>
          {kit(homeCount, fills.home, 'home')}
          {kit(drawCount, undefined, 'draw')}
          {kit(awayCount, fills.away, 'away')}
        </>
      )}
    </div>
  );
}
