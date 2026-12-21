import { Avatar } from '../Avatar/Avatar.tsx';
import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { pointsLabel } from '../ResultsCard/ResultsCard.tsx';
import a11y from '../shared/a11y.module.css';
import styles from './PickList.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';
import type { ScorePoints } from '../ResultsCard/ResultsCard.tsx';
import type { CSSProperties } from 'react';

export interface PickListRow {
  /** Stable id for the row (the membership id). */
  id: string;
  name: string;
  /** The signed-in player: tinted, and read as "You". */
  you?: boolean;
  /** The score they typed; left out if they typed none. */
  score?: { home: number; away: number };
  /** What the score earned, at full time, in a score league. */
  points?: ScorePoints;
  /** Home or Away, in a home or away league. Left out if they didn't pick. */
  side?: Pick;
  /** Whether `side` was right, at full time. */
  outcome?: 'right' | 'wrong';
}

/** One of a big league's most picked scores for a match (#497). */
export interface MostPickedScore {
  score: { home: number; away: number };
  /** Share of the league's picks for the match, 0 to 100. */
  share: number;
  /** What the score earned, at full time. */
  points?: ScorePoints;
}

export interface PickListProps {
  /** Already in order: the component doesn't sort. */
  rows: readonly PickListRow[];
  /**
   * `scores` for a score league: each score with its points badge. `sides` for a home or away
   * league: Home or Away with a tick or cross and 1 or 0, after the score when there is one.
   */
  mode?: 'scores' | 'sides';
  /** A big league's most picked scores, under the rows: up to three, most picked first (#497). */
  mostPicked?: readonly MostPickedScore[];
  /** A button under the rows, e.g. "See all 1,480 picks", that opens the full list. */
  more?: { label: string; onSelect: () => void };
  /** What the list is, for screen readers: "Picks in Arsenal 2–1 Everton". */
  label: string;
  className?: string;
}

const scoreText = (score: { home: number; away: number }) =>
  `${String(score.home)} – ${String(score.away)}`;

const sideWords = { home: 'Home', away: 'Away', draw: 'Draw' } as const;

/**
 * How everyone in a league picked one match (not in Penpot yet), under its result on the league's
 * Picks tab (#496). One row per player: name, score and points, or Home or Away in a home or away
 * league.
 */
export function PickList({
  rows,
  mode = 'scores',
  mostPicked,
  more,
  label,
  className,
}: PickListProps) {
  const top = Math.max(1, ...(mostPicked ?? []).map((entry) => entry.share));
  return (
    <div className={[styles.list, className].filter(Boolean).join(' ')}>
      <ul className={styles.rows} aria-label={label}>
        {rows.map((row) => (
          <li
            key={row.id}
            className={[styles.row, row.you === true && styles.you].filter(Boolean).join(' ')}
          >
            <Avatar name={row.name} size="sm" you={row.you} />
            <span className={styles.name} dir="auto">
              {row.you === true ? 'You' : row.name}
            </span>
            {mode === 'scores' ? <ScoreCells row={row} /> : <SideCells row={row} />}
          </li>
        ))}
      </ul>
      {mostPicked !== undefined && mostPicked.length > 0 && (
        <section className={styles.mostPicked} aria-label="Most picked scores">
          <p className={styles.overline} aria-hidden="true">
            Most picked
          </p>
          <ul className={styles.rows}>
            {mostPicked.map((entry) => (
              <li key={scoreText(entry.score)} className={styles.mostRow}>
                <span className={styles.score}>{scoreText(entry.score)}</span>
                <span className={styles.bar} aria-hidden="true">
                  <span
                    className={[styles.fill, entry.points?.kind === 'exact' && styles.exactFill]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ '--share': `${String((entry.share / top) * 100)}%` } as CSSProperties}
                  />
                </span>
                <span className={styles.share}>{entry.share}%</span>
                <span className={styles.end}>
                  {entry.points !== undefined && (
                    <Badge kind={badgeKind[entry.points.kind]}>
                      {pointsLabel(entry.points)}
                      {entry.points.points === 0 && (
                        <span className={a11y.visuallyHidden}> points</span>
                      )}
                    </Badge>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {more !== undefined && (
        <button
          type="button"
          className={styles.more}
          aria-haspopup="dialog"
          onClick={more.onSelect}
        >
          {more.label}
        </button>
      )}
    </div>
  );
}

function ScoreCells({ row }: { row: PickListRow }) {
  if (row.score === undefined) return <span className={styles.none}>No pick</span>;
  return (
    <>
      <span className={styles.score}>{scoreText(row.score)}</span>
      <span className={styles.end}>
        {row.points !== undefined && (
          <Badge kind={badgeKind[row.points.kind]}>
            {pointsLabel(row.points)}
            {row.points.points === 0 && <span className={a11y.visuallyHidden}> points</span>}
          </Badge>
        )}
      </span>
    </>
  );
}

const badgeKind = { exact: 'strong', result: 'success', wrong: 'danger' } as const;

function SideCells({ row }: { row: PickListRow }) {
  if (row.side === undefined) return <span className={styles.none}>No pick</span>;
  return (
    <>
      <span className={styles.score}>{row.score === undefined ? '' : scoreText(row.score)}</span>
      <span className={[styles.side, row.outcome && styles[row.outcome]].filter(Boolean).join(' ')}>
        {sideWords[row.side]}
        {row.outcome === 'right' && <Icon name="check" size="sm" />}
        {row.outcome === 'wrong' && <Icon name="close" size="sm" />}
        {row.outcome !== undefined && <span className={a11y.visuallyHidden}>, {row.outcome}</span>}
      </span>
      <span className={[styles.end, styles.sidePoints].join(' ')}>
        {row.outcome !== undefined && (
          <>
            {row.outcome === 'right' ? 1 : 0}
            <span className={a11y.visuallyHidden}>
              {row.outcome === 'right' ? ' point' : ' points'}
            </span>
          </>
        )}
      </span>
    </>
  );
}
