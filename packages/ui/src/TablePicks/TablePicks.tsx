import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './TablePicks.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';

export interface TablePicksTeam {
  /** Three letters: "ARS". A Home or Away pick shows it in its cell. */
  code: string;
  name: string;
  /** Kit colour as `#rrggbb`, already switched to the away kit when the two clash. */
  colour: string;
  /** The pool's logo for this team, shown in place of the shirt. */
  logo?: string;
}

export interface TablePicksMatch {
  id: string;
  home: TablePicksTeam;
  away: TablePicksTeam;
  /** Under the two teams: the score once the match starts ("2–0"), the kickoff time before. */
  line: string;
  /** The column's name for screen readers: "Arsenal 2–0 Chelsea, full time". */
  label: string;
}

export interface TablePick {
  side: Pick;
  /** The typed score, in a score league: shown in place of the team. */
  score?: { home: number; away: number };
  /** Leave out while the match is still to play. */
  outcome?: 'right' | 'wrong';
  /** What a score earned at full time: 3, 1 or 0. */
  points?: number;
}

export interface TablePicksRow {
  /** The membership id: the same as the table row beside it. */
  id: string;
  /** Read out as each row's header. The name shows in the table beside it, so not here. */
  name: string;
  you?: boolean;
  /** After the deadline: picks by match id. A match with no entry wasn't picked. */
  picks?: Readonly<Record<string, TablePick>>;
  /** After the deadline: the points this week. */
  week?: number;
  /** Before the deadline: how many matches the player has picked. Leave out for a player who can't pick. */
  picked?: number;
}

export interface TablePicksProps {
  /** Names the table for screen readers, e.g. "Picks in Matchweek 24". */
  caption: string;
  matches: readonly TablePicksMatch[];
  /** In the order of the season table's rows, which this lines up with. */
  rows: readonly TablePicksRow[];
  /** The rows after the table's "Your place" gap, when it has one. */
  aroundYou?: readonly TablePicksRow[];
  /** Before the deadline: no picks, only whether each player is in. */
  sealed?: boolean;
  /** How many matches can be picked, when a moved match can't be: the "of 9" in "4 of 9 picked". */
  pickable?: number;
  className?: string;
}

const noRows: readonly TablePicksRow[] = [];

const scoreText = (score: { home: number; away: number }) =>
  `${String(score.home)}–${String(score.away)}`;

const sideCode = (match: TablePicksMatch, side: Pick) =>
  side === 'home' ? match.home.code : side === 'away' ? match.away.code : 'Draw';

const sideName = (match: TablePicksMatch, side: Pick) =>
  side === 'home' ? match.home.name : side === 'away' ? match.away.name : 'Draw';

/** "+6", or "0". */
const signed = (value: number) => (value > 0 ? `+${String(value)}` : String(value));

function PickCell({ match, pick }: { match: TablePicksMatch; pick: TablePick | undefined }) {
  if (pick === undefined) {
    return (
      <span className={styles.none}>
        <span aria-hidden="true">·</span>
        <span className={a11y.visuallyHidden}>No pick</span>
      </span>
    );
  }
  const right =
    pick.score === undefined
      ? pick.outcome === 'right'
      : pick.points !== undefined && pick.points > 0;
  const wrong = pick.score === undefined ? pick.outcome === 'wrong' : pick.points === 0;
  const text = pick.score === undefined ? sideCode(match, pick.side) : scoreText(pick.score);
  const spoken =
    pick.score === undefined
      ? [sideName(match, pick.side), pick.outcome].filter(Boolean).join(', ')
      : pick.points === undefined
        ? text
        : `${text}, ${String(pick.points)} ${pick.points === 1 ? 'point' : 'points'}`;
  return (
    <span
      className={[
        styles.pick,
        right && styles.right,
        pick.points === 3 && styles.exact,
        wrong && styles.wrong,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span aria-hidden="true">{text}</span>
      <span className={a11y.visuallyHidden}>{spoken}</span>
    </span>
  );
}

function StatusCell({ picked, total }: { picked: number | undefined; total: number }) {
  if (picked === undefined) {
    return (
      <span className={styles.none}>
        <span aria-hidden="true">–</span>
        <span className={a11y.visuallyHidden}>Can’t pick</span>
      </span>
    );
  }
  if (total > 0 && picked >= total) {
    return (
      <span className={styles.in}>
        <Icon name="check" size="sm" />
        In
      </span>
    );
  }
  return (
    <span className={styles.waiting}>
      {picked === 0 ? 'Still to pick' : `${String(picked)} of ${String(total)} picked`}
    </span>
  );
}

/**
 * One round's picks, one column per match, with each row in line with the same player's row of
 * the season table beside it (#723). Pair it with `SeasonTable`'s `aligned`, which has the same row
 * heights. After the deadline each cell shows the team picked (or the score, in a score league),
 * green when it's right; before it, only whether each player is in. It never holds a pick before
 * the deadline: the caller only passes picks once they are open.
 */
export function TablePicks({
  caption,
  matches,
  rows,
  aroundYou = noRows,
  sealed = false,
  pickable,
  className,
}: TablePicksProps) {
  const columns = 1 + (sealed ? 1 : matches.length + 1);
  const renderRow = (row: TablePicksRow) => (
    <tr key={row.id} className={row.you === true ? styles.you : undefined}>
      <th scope="row" className={styles.nameCell}>
        <span className={a11y.visuallyHidden}>
          {row.name}
          {row.you === true && ' (you)'}
        </span>
      </th>
      {sealed ? (
        <td colSpan={Math.max(1, matches.length)} className={styles.status}>
          <StatusCell picked={row.picked} total={pickable ?? matches.length} />
        </td>
      ) : (
        <>
          {matches.map((match) => (
            <td key={match.id} className={styles.cell}>
              <PickCell match={match} pick={row.picks?.[match.id]} />
            </td>
          ))}
          <td className={styles.week}>{row.week === undefined ? '–' : signed(row.week)}</td>
        </>
      )}
    </tr>
  );

  return (
    <div className={[styles.card, className].filter(Boolean).join(' ')}>
      <div
        className={styles.scroll}
        role="region"
        aria-label={caption}
        // In the tab order so a round with more matches than fit can still be scrolled from the
        // keyboard, as axe asks of a scrolling region.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the region is the scroller
        tabIndex={0}
      >
        <table className={styles.table}>
          <caption className={a11y.visuallyHidden}>{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={styles.nameCell}>
                <span className={a11y.visuallyHidden}>Player</span>
              </th>
              {matches.map((match) => (
                <th key={match.id} scope="col" className={styles.matchCol}>
                  <span className={styles.match} aria-hidden="true">
                    {/* Each team's logo, or its shirt, over its code, so a team reads without one. */}
                    <span className={styles.teams}>
                      {(['home', 'away'] as const).map((side) => (
                        <span key={side} className={styles.team}>
                          <Shirt
                            className={styles.shirt}
                            colour={match[side].colour}
                            logo={match[side].logo}
                          />
                          <span className={styles.code}>{match[side].code}</span>
                        </span>
                      ))}
                    </span>
                    <span className={styles.line}>{match.line}</span>
                  </span>
                  <span className={a11y.visuallyHidden}>{match.label}</span>
                </th>
              ))}
              {!sealed && (
                <th scope="col" className={styles.weekCol}>
                  Week
                </th>
              )}
            </tr>
          </thead>
          <tbody>{rows.map(renderRow)}</tbody>
          {aroundYou.length > 0 && (
            <tbody>
              <tr className={styles.gapRow}>
                <td colSpan={columns}>
                  <span className={a11y.visuallyHidden}>Your place</span>
                </td>
              </tr>
              {aroundYou.map(renderRow)}
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
