import { Avatar } from '../Avatar/Avatar.tsx';
import { FormBars } from '../FormBars/FormBars.tsx';
import { Movement } from '../Movement/Movement.tsx';
import a11y from '../shared/a11y.module.css';
import { PlainLink } from '../shared/link.tsx';
import styles from './SeasonTable.module.css';

import type { LinkComponent } from '../shared/link.tsx';

export interface StandingRow {
  /** Stable id for the row (the player id). */
  id: string;
  name: string;
  rank: number;
  /** Shares the rank with another player: shown as "=2". */
  tied?: boolean;
  /** Places moved since last matchweek. Leave out in week one. */
  change?: number;
  /** Points in each of the last weeks, oldest first; `null` for a missed week. */
  form: readonly (number | null)[];
  points: number;
  /** Points this matchweek, for the optional "Wk" column. */
  roundPoints?: number;
  /** Points behind the leader, for the optional "Gap" column. */
  gap?: number;
  /** Exact scores so far, for the optional "Exact" column (#469). */
  exact?: number;
  /** Right results that weren't exact, for the optional "Result" column. */
  results?: number;
  /** The signed-in player's row. */
  you?: boolean;
  /** Makes the name a link, e.g. to the page that compares you with the player (#597). */
  href?: string;
}

export interface SeasonTableProps {
  rows: readonly StandingRow[];
  /** Names the table for screen readers, e.g. "Season table after matchweek 14". */
  caption: string;
  /** Show this matchweek's points ("Wk") and the gap to the leader ("Gap"). Desktop has room. */
  showRound?: boolean;
  showGap?: boolean;
  /** Show exact scores ("Exact") and other right results ("Result"), for a score league (#469). */
  showCounts?: boolean;
  /**
   * The phone layout (#521): rank, player and points only. Movement sits under the rank, and with
   * `showCounts` the counts sit on a grey line under the name. No form bars, week or gap.
   */
  compact?: boolean;
  /** Most points a week can give, for the form bars. */
  maxPerWeek?: number;
  /**
   * The signed-in player and the players either side of them, shown under the rows after a gap
   * when the player is not among `rows` (a page of a big table, #449).
   */
  aroundYou?: readonly StandingRow[];
  /**
   * Fixed row heights, the same as `TablePicks`, so a round's picks beside the table line up with
   * its rows (#723).
   */
  aligned?: boolean;
  linkAs?: LinkComponent;
  className?: string;
}

/** "+7" or "−3", with a real minus sign (U+2212), which lines up with the plus. */
const signed = (value: number) =>
  value > 0 ? `+${String(value)}` : value < 0 ? `\u2212${String(-value)}` : String(value);

const noRows: readonly StandingRow[] = [];

/** "10 exact · 1 result". */
const countsLine = (exact: number, results: number) =>
  `${String(exact)} exact · ${String(results)} ${results === 1 ? 'result' : 'results'}`;

/**
 * The pool's league table (Penpot `table / season-table` and `table / table-row`). A real
 * `<table>`, so screen readers can move by row and column; the player name is each row's header.
 */
export function SeasonTable({
  rows,
  caption,
  showRound = false,
  showGap = false,
  showCounts = false,
  compact = false,
  maxPerWeek,
  aroundYou = noRows,
  aligned = false,
  linkAs: Link = PlainLink,
  className,
}: SeasonTableProps) {
  const wide = !compact;
  const columns = compact ? 3 : 4 + Number(showRound) + Number(showGap) + 2 * Number(showCounts);
  const renderRow = (row: StandingRow) => (
    <tr key={row.id} className={row.you === true ? styles.you : undefined}>
      <td>
        <span
          className={[styles.rankCell, compact && styles.rankStacked].filter(Boolean).join(' ')}
        >
          <span className={styles.rank}>
            <span aria-hidden="true">
              {row.tied === true ? '=' : ''}
              {row.rank}
            </span>
            <span className={a11y.visuallyHidden}>
              {row.tied === true ? `${String(row.rank)}, tied` : String(row.rank)}
            </span>
          </span>
          {row.change !== undefined && (wide || row.change !== 0) && (
            <Movement change={row.change} />
          )}
        </span>
      </td>
      <th scope="row" className={styles.playerCell}>
        <span className={styles.player}>
          <Avatar name={row.name} you={row.you} className={styles.avatar} />
          <span className={styles.nameBlock}>
            <span className={styles.nameLine}>
              <span className={styles.name} dir="auto">
                {row.href === undefined ? (
                  row.name
                ) : (
                  <Link href={row.href} className={styles.link}>
                    {row.name}
                  </Link>
                )}
              </span>
              {row.you === true && (
                <>
                  {/* Keeps "Mo (you)" two words for screen readers; the gap does it on screen. */}{' '}
                  <span className={styles.youTag}>(you)</span>
                </>
              )}
            </span>
            {compact && showCounts && row.exact !== undefined && row.results !== undefined && (
              <span className={styles.counts}>{countsLine(row.exact, row.results)}</span>
            )}
          </span>
        </span>
      </th>
      {wide && (
        <td>
          <FormBars points={row.form} max={maxPerWeek} />
        </td>
      )}
      {wide && showRound && (
        <td className={styles.number}>
          {row.roundPoints === undefined ? '–' : signed(row.roundPoints)}
        </td>
      )}
      {wide && showGap && (
        <td className={styles.number}>
          {row.gap === undefined || row.gap === 0 ? '–' : signed(-Math.abs(row.gap))}
        </td>
      )}
      {wide && showCounts && (
        <>
          <td className={styles.number}>{row.exact ?? '–'}</td>
          <td className={styles.number}>{row.results ?? '–'}</td>
        </>
      )}
      <td className={styles.points}>{row.points}</td>
    </tr>
  );

  return (
    <div className={[styles.card, className].filter(Boolean).join(' ')}>
      <table
        className={[styles.table, compact && styles.compact, aligned && styles.aligned]
          .filter(Boolean)
          .join(' ')}
      >
        <caption className={a11y.visuallyHidden}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.rankCol}>
              #
            </th>
            <th scope="col" className={styles.playerCol}>
              Player
            </th>
            {wide && (
              <th scope="col" className={styles.formCol}>
                Last 5
              </th>
            )}
            {wide && showRound && (
              <th scope="col" className={styles.numberCol}>
                Wk
              </th>
            )}
            {wide && showGap && (
              <th scope="col" className={styles.numberCol}>
                Gap
              </th>
            )}
            {wide && showCounts && (
              <>
                <th scope="col" className={styles.numberCol}>
                  Exact
                </th>
                <th scope="col" className={styles.numberCol}>
                  Result
                </th>
              </>
            )}
            <th scope="col" className={[styles.numberCol, styles.pointsCol].join(' ')}>
              Pts
            </th>
          </tr>
        </thead>
        <tbody>{rows.map(renderRow)}</tbody>
        {aroundYou.length > 0 && (
          <tbody>
            <tr className={styles.gapRow}>
              <td colSpan={columns}>Your place</td>
            </tr>
            {aroundYou.map(renderRow)}
          </tbody>
        )}
      </table>
    </div>
  );
}
