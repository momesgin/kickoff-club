import { Avatar } from '../Avatar/Avatar.tsx';
import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './MatchPicks.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';
import type { SplitTeam } from '../SplitBar/split-colours.ts';

export interface MatchPicker {
  /** Stable id for the row (the membership id). */
  id: string;
  name: string;
  /** The signed-in player: first in their group and tinted. */
  you?: boolean;
  /** Left out if they didn't pick this match. */
  pick?: Pick;
  /** The score they typed, in a score league (#469). */
  score?: { home: number; away: number };
  /** What the score earned, at full time. */
  points?: 'exact' | 'result' | 'wrong';
}

export interface MatchPicksProps {
  home: SplitTeam;
  away: SplitTeam;
  players: readonly MatchPicker[];
  /** The side that won, at full time. Its group goes first with a tick, the others get a cross. */
  winner?: Pick;
  /**
   * `scores` for a score league (#469): each player's typed score, grouped by what it earned at
   * full time (exact score, right result, wrong), or in one list before then.
   */
  mode?: 'sides' | 'scores';
  className?: string;
}

const scoreGroups = [
  { points: 'exact', label: 'Exact score', value: '+3' },
  { points: 'result', label: 'Right result', value: '+1' },
  { points: 'wrong', label: 'Wrong', value: '0' },
] as const;

const scoreText = (score: { home: number; away: number }) =>
  `${String(score.home)} – ${String(score.away)}`;

const sideOrder: readonly Pick[] = ['home', 'draw', 'away'];

/**
 * Who picked what in one match, grouped by side (not in Penpot yet), for the sheet
 * that opens from a result card. At full time the winning side comes first; players who didn't
 * pick come last.
 */
export function MatchPicks({
  home,
  away,
  players,
  winner,
  mode = 'sides',
  className,
}: MatchPicksProps) {
  if (mode === 'scores') return <ScorePicks players={players} className={className} />;
  const sides =
    winner === undefined ? sideOrder : [winner, ...sideOrder.filter((s) => s !== winner)];
  const byName = (a: MatchPicker, b: MatchPicker) =>
    Number(b.you === true) - Number(a.you === true) || a.name.localeCompare(b.name);
  const groups = [
    ...sides.map((side) => ({ side, players: players.filter((p) => p.pick === side) })),
    { side: undefined, players: players.filter((p) => p.pick === undefined) },
  ].filter((group) => group.players.length > 0);

  const heading = (side: Pick | undefined) => {
    if (side === undefined) return { label: 'No pick', mark: null };
    if (side === 'draw') {
      return {
        label: 'Draw',
        mark: (
          <span className={styles.drawMark} aria-hidden="true">
            D
          </span>
        ),
      };
    }
    const team = side === 'home' ? home : away;
    return {
      label: team.name,
      mark: <Shirt colour={team.colour} logo={team.logo} />,
    };
  };

  return (
    <div className={[styles.groups, className].filter(Boolean).join(' ')}>
      {groups.map(({ side, players: group }) => {
        const { label, mark } = heading(side);
        const result =
          winner === undefined || side === undefined
            ? undefined
            : side === winner
              ? 'right'
              : 'wrong';
        return (
          <section key={side ?? 'none'} className={styles.group}>
            <h3
              className={[
                styles.header,
                result && styles[result],
                side === undefined && styles.none,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {mark}
              <span className={styles.label} dir="auto">
                {label}
              </span>
              {result === 'right' && <Icon name="check" size="sm" className={styles.icon} />}
              {result === 'wrong' && <Icon name="close" size="sm" className={styles.icon} />}
              {result !== undefined && <span className={a11y.visuallyHidden}>, {result}</span>}
              <span className={styles.count}>
                <span className={a11y.visuallyHidden}>, </span>
                {group.length}
                <span className={a11y.visuallyHidden}>
                  {group.length === 1 ? ' player' : ' players'}
                </span>
              </span>
            </h3>
            <ul className={styles.rows}>
              {[...group].sort(byName).map((player) => (
                <li
                  key={player.id}
                  className={[styles.row, player.you === true && styles.you]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <Avatar name={player.name} size="sm" you={player.you} />
                  <span className={styles.name} dir="auto">
                    {player.name}
                    {player.you === true && <span className={styles.youTag}> (you)</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** A score league's sheet (#469): players by points, best first, each with their score. */
function ScorePicks({
  players,
  className,
}: {
  players: readonly MatchPicker[];
  className: string | undefined;
}) {
  const byName = (a: MatchPicker, b: MatchPicker) =>
    Number(b.you === true) - Number(a.you === true) || a.name.localeCompare(b.name);
  const picked = players.filter((p) => p.score !== undefined);
  const scored = picked.some((p) => p.points !== undefined);
  const groups = [
    ...(scored
      ? scoreGroups.map((group) => ({
          key: group.points,
          label: group.label,
          value: group.value,
          players: picked.filter((p) => p.points === group.points),
        }))
      : [{ key: 'picks', label: 'Picks', value: undefined, players: picked }]),
    {
      key: 'none',
      label: 'No pick',
      value: undefined,
      players: players.filter((p) => p.score === undefined),
    },
  ].filter((group) => group.players.length > 0);

  return (
    <div className={[styles.groups, className].filter(Boolean).join(' ')}>
      {groups.map((group) => (
        <section key={group.key} className={styles.group}>
          <h3
            className={[
              styles.header,
              group.key === 'exact' || group.key === 'result' ? styles.right : undefined,
              group.key === 'wrong' && styles.wrong,
              group.key === 'none' && styles.none,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={styles.label}>{group.label}</span>
            <span className={styles.count}>
              <span className={a11y.visuallyHidden}>, </span>
              {group.players.length}
              <span className={a11y.visuallyHidden}>
                {group.players.length === 1 ? ' player' : ' players'}
              </span>
            </span>
            {group.value !== undefined && (
              <span className={styles.points}>
                {group.value}
                <span className={a11y.visuallyHidden}> points</span>
              </span>
            )}
          </h3>
          <ul className={styles.rows}>
            {[...group.players].sort(byName).map((player) => (
              <li
                key={player.id}
                className={[styles.row, player.you === true && styles.you]
                  .filter(Boolean)
                  .join(' ')}
              >
                <Avatar name={player.name} size="sm" you={player.you} />
                <span className={styles.name} dir="auto">
                  {player.name}
                  {player.you === true && <span className={styles.youTag}> (you)</span>}
                </span>
                {player.score !== undefined && (
                  <span className={styles.score}>{scoreText(player.score)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
