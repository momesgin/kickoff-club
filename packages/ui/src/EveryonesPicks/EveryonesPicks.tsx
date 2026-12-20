'use client';

import { useState } from 'react';

import { Avatar } from '../Avatar/Avatar.tsx';
import { Button } from '../Button/Button.tsx';
import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './EveryonesPicks.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';

interface PicksTeam {
  /** Three letters for the column heading: "ARS". */
  code: string;
  name: string;
  /** Kit colour as `#rrggbb`, already switched to the away kit when the two clash. */
  colour: string;
  /** The pool's logo for this team, shown in place of the shirt (#211). */
  logo?: string;
}

export interface PicksMatch {
  id: string;
  home: PicksTeam;
  away: PicksTeam;
}

export interface PlayerPick {
  side: Pick;
  /** Leave out while the match is still to play. */
  outcome?: 'right' | 'wrong';
  /** The typed score, in a score league (#469): shown in place of the side. */
  score?: { home: number; away: number };
  /** What the score earned at full time: 3, 1 or 0. */
  points?: number;
}

const scoreText = (score: { home: number; away: number }) =>
  `${String(score.home)}–${String(score.away)}`;

/** "2–1, 3 points" for screen readers, "2–1" otherwise. */
const scoreLabel = (pick: PlayerPick & { score: { home: number; away: number } }) =>
  pick.points === undefined
    ? scoreText(pick.score)
    : `${scoreText(pick.score)}, ${String(pick.points)} ${pick.points === 1 ? 'point' : 'points'}`;

export interface PlayerPicks {
  /** Stable id for the row (the membership id). */
  id: string;
  name: string;
  /** Place in the round. */
  rank: number;
  /** Shares the place with another player: shown as "=2". */
  tied?: boolean;
  /** Correct picks this round. */
  correct: number;
  /** Points this round. */
  points: number;
  /** The signed-in player: pinned on top and tinted. */
  you?: boolean;
  /** Picks by match id. A match with no entry wasn't picked. */
  picks: Readonly<Record<string, PlayerPick>>;
}

export interface EveryonesPicksProps {
  matches: readonly PicksMatch[];
  /** In round order. Your row moves to the top. */
  players: readonly PlayerPicks[];
  /** Matches played so far: the "of 10" in "8/10". */
  counted: number;
  /** Names the table for screen readers, e.g. "Everyone's picks in matchweek 14". */
  caption: string;
  /** Rows shown before "Show all", on phones and on wide screens. */
  limit?: { phone: number; wide: number };
  /** The "Show all" button's words, e.g. for one page of a big league (#449). */
  showAllLabel?: string;
  className?: string;
}

const defaultLimit = { phone: 8, wide: 10 } as const;

const sideName = (match: PicksMatch, side: Pick) =>
  side === 'home' ? match.home.name : side === 'away' ? match.away.name : 'Draw';

const outcomeWord = { right: 'right', wrong: 'wrong' } as const;

function RankLabel({ rank, tied }: { rank: number; tied: boolean | undefined }) {
  return (
    <span className={styles.rank}>
      <span aria-hidden="true">
        {tied === true ? '=' : ''}
        {rank}
      </span>
      <span className={a11y.visuallyHidden}>
        {tied === true ? `${String(rank)}, tied` : String(rank)}
      </span>
    </span>
  );
}

/** One pick as a shirt in the picked team's colour; faded when it was wrong. */
function PickMark({ match, pick }: { match: PicksMatch; pick: PlayerPick | undefined }) {
  if (pick === undefined) {
    return (
      <span className={styles.none}>
        <span aria-hidden="true">–</span>
        <span className={a11y.visuallyHidden}>No pick</span>
      </span>
    );
  }
  if (pick.score !== undefined) {
    return (
      <span
        className={[
          styles.scorePick,
          pick.points === 3 && styles.exact,
          pick.points === 1 && styles.right,
          pick.points === 0 && styles.wrongScore,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span aria-hidden="true">{scoreText(pick.score)}</span>
        <span className={a11y.visuallyHidden}>{scoreLabel({ ...pick, score: pick.score })}</span>
      </span>
    );
  }
  const name = sideName(match, pick.side);
  const label = pick.outcome === undefined ? name : `${name}, ${outcomeWord[pick.outcome]}`;
  if (pick.side === 'draw') {
    return (
      <span
        className={[styles.draw, pick.outcome === 'wrong' && styles.wrong]
          .filter(Boolean)
          .join(' ')}
      >
        <span aria-hidden="true">D</span>
        <span className={a11y.visuallyHidden}>{label}</span>
      </span>
    );
  }
  return (
    <Shirt
      colour={pick.side === 'home' ? match.home.colour : match.away.colour}
      logo={pick.side === 'home' ? match.home.logo : match.away.logo}
      label={label}
      className={pick.outcome === 'wrong' ? styles.wrong : undefined}
    />
  );
}

/**
 * The round leaderboard with every player's picks (Penpot `results / everyones-picks` and the
 * desktop Results grid). Phones get one row per player that opens to their picks; wide screens a
 * grid with a column per match. Only show it after the deadline: it lists picks in the open.
 */
export function EveryonesPicks({
  matches,
  players,
  counted,
  caption,
  limit = defaultLimit,
  showAllLabel,
  className,
}: EveryonesPicksProps) {
  const [showAll, setShowAll] = useState(false);
  const rows = [...players.filter((p) => p.you === true), ...players.filter((p) => p.you !== true)];
  const phoneRows = showAll ? rows : rows.slice(0, limit.phone);
  const wideRows = showAll ? rows : rows.slice(0, limit.wide);
  const showAllButton = (hidden: boolean, layout: string) =>
    !showAll &&
    hidden && (
      <Button
        kind="secondary"
        className={[styles.showAll, layout].join(' ')}
        onClick={() => {
          setShowAll(true);
        }}
      >
        {showAllLabel ?? `Show all ${String(rows.length)} players`}
      </Button>
    );

  return (
    <div className={[styles.card, className].filter(Boolean).join(' ')}>
      {/* Phones: a row per player that opens to their picks. */}
      <ul className={[styles.list, styles.phone].join(' ')} aria-label={caption}>
        {phoneRows.map((player) => (
          <li key={player.id}>
            <details
              className={[styles.row, player.you === true && styles.you].filter(Boolean).join(' ')}
            >
              <summary className={styles.summary}>
                <RankLabel rank={player.rank} tied={player.tied} />
                <Avatar name={player.name} size="sm" you={player.you} />
                <span className={styles.name} dir="auto">
                  {player.name}
                  {player.you === true && <span className={a11y.visuallyHidden}> (you)</span>}
                </span>
                <span className={styles.score}>
                  {player.correct}/{counted}
                  <span className={a11y.visuallyHidden}> right</span>
                </span>
                <Icon name="chevron-down" className={styles.chevron} />
              </summary>
              <ul className={styles.picks}>
                {matches.map((match) => {
                  const pick = player.picks[match.id];
                  return (
                    <li key={match.id} className={styles.pick}>
                      <span className={styles.fixture} dir="auto">
                        {match.home.name} v {match.away.name}
                      </span>
                      <span
                        className={[
                          styles.picked,
                          pick?.outcome === 'right' && styles.right,
                          pick?.outcome === 'wrong' && styles.wrongText,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {pick?.outcome === 'right' && <Icon name="check" size="sm" />}
                        {pick?.outcome === 'wrong' && <Icon name="close" size="sm" />}
                        {pick === undefined
                          ? 'No pick'
                          : pick.score === undefined
                            ? sideName(match, pick.side)
                            : scoreText(pick.score)}
                        {pick?.score !== undefined && pick.points !== undefined && (
                          <span className={styles.pointsTag}>
                            {pick.points > 0 ? `+${String(pick.points)}` : '0'}
                            <span className={a11y.visuallyHidden}> points</span>
                          </span>
                        )}
                        {pick?.outcome !== undefined && (
                          <span className={a11y.visuallyHidden}>, {outcomeWord[pick.outcome]}</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      {showAllButton(rows.length > limit.phone, styles.phone ?? '')}

      {/* Wide screens: a grid with a column per match. */}
      <div className={[styles.scroll, styles.wide].join(' ')}>
        <table className={styles.table}>
          <caption className={a11y.visuallyHidden}>{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={styles.playerCol}>
                Player
              </th>
              {matches.map((match) => (
                <th key={match.id} scope="col" className={styles.matchCol}>
                  <span aria-hidden="true" className={styles.codes}>
                    <span>{match.home.code}</span>
                    <span>{match.away.code}</span>
                  </span>
                  <span className={a11y.visuallyHidden}>
                    {match.home.name} v {match.away.name}
                  </span>
                </th>
              ))}
              <th scope="col" className={styles.pointsCol}>
                Pts
              </th>
            </tr>
          </thead>
          <tbody>
            {wideRows.map((player) => (
              <tr key={player.id} className={player.you === true ? styles.you : undefined}>
                <th scope="row" className={styles.playerCell}>
                  <span className={styles.player}>
                    <RankLabel rank={player.rank} tied={player.tied} />
                    <Avatar name={player.name} size="sm" you={player.you} />
                    <span className={styles.name} dir="auto">
                      {player.name}
                      {player.you === true && <span className={a11y.visuallyHidden}> (you)</span>}
                    </span>
                  </span>
                </th>
                {matches.map((match) => (
                  <td key={match.id} className={styles.mark}>
                    <PickMark match={match} pick={player.picks[match.id]} />
                  </td>
                ))}
                <td className={styles.points}>{player.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showAllButton(rows.length > limit.wide, styles.wide ?? '')}
    </div>
  );
}
