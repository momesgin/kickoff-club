import { Avatar } from '../Avatar/Avatar.tsx';
import { FormBars } from '../FormBars/FormBars.tsx';
import { Movement } from '../Movement/Movement.tsx';
import a11y from '../shared/a11y.module.css';
import styles from './SeasonTable.module.css';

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
  /** Most points a week can give, for the form bars. */
  maxPerWeek?: number;
  /**
   * The signed-in player and the players either side of them, shown under the rows after a gap
   * when the player is not among `rows` (a page of a big table, #449).
   */
  aroundYou?: readonly StandingRow[];
  className?: string;
}

/** "+7" or "−3", with a real minus sign (U+2212), which lines up with the plus. */
const signed = (value: number) =>
  value > 0 ? `+${String(value)}` : value < 0 ? `\u2212${String(-value)}` : String(value);

const noRows: readonly StandingRow[] = [];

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
  maxPerWeek,
  aroundYou = noRows,
  className,
}: SeasonTableProps) {
  const columns = 4 + Number(showRound) + Number(showGap) + 2 * Number(showCounts);
  const renderRow = (row: StandingRow) => (
    <tr key={row.id} className={row.you === true ? styles.you : undefined}>
      <td>
        <span className={styles.rankCell}>
          <span className={styles.rank}>
            <span aria-hidden="true">
              {row.tied === true ? '=' : ''}
              {row.rank}
            </span>
            <span className={a11y.visuallyHidden}>
              {row.tied === true ? `${String(row.rank)}, tied` : String(row.rank)}
            </span>
          </span>
          {row.change !== undefined && <Movement change={row.change} />}
        </span>
      </td>
      <th scope="row" className={styles.playerCell}>
        <span className={styles.player}>
          <Avatar name={row.name} you={row.you} className={styles.avatar} />
          <span className={styles.nameLine}>
            <span className={styles.name} dir="auto">
              {row.name}
            </span>
            {row.you === true && (
              <>
                {/* Keeps "Mo (you)" two words for screen readers; the gap does it on screen. */}{' '}
                <span className={styles.youTag}>(you)</span>
              </>
            )}
          </span>
        </span>
      </th>
      <td>
        <FormBars points={row.form} max={maxPerWeek} />
      </td>
      {showRound && (
        <td className={styles.number}>
          {row.roundPoints === undefined ? '–' : signed(row.roundPoints)}
        </td>
      )}
      {showGap && (
        <td className={styles.number}>
          {row.gap === undefined || row.gap === 0 ? '–' : signed(-Math.abs(row.gap))}
        </td>
      )}
      {showCounts && (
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
      <table className={styles.table}>
        <caption className={a11y.visuallyHidden}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.rankCol}>
              #
            </th>
            <th scope="col" className={styles.playerCol}>
              Player
            </th>
            <th scope="col" className={styles.formCol}>
              Last 5
            </th>
            {showRound && (
              <th scope="col" className={styles.numberCol}>
                Wk
              </th>
            )}
            {showGap && (
              <th scope="col" className={styles.numberCol}>
                Gap
              </th>
            )}
            {showCounts && (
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
