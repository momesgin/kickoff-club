import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import { SplitBar } from '../SplitBar/SplitBar.tsx';
import styles from './ResultsCard.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';
import type { SplitTeam } from '../SplitBar/split-colours.ts';
import type { ReactNode } from 'react';

/**
 * `sealed` before the round's deadline (nobody's picks show), `upcoming` after it for a match not
 * yet started (picks show, no score), `live` while playing, `final` at full time, `corrected` when
 * an admin fixed a wrong result from the data feed.
 */
export type ResultStatus = 'sealed' | 'upcoming' | 'live' | 'final' | 'corrected';

export interface ResultsCardProps {
  home: SplitTeam;
  away: SplitTeam;
  status: ResultStatus;
  /** Goals, once the match has started. */
  score?: { home: number; away: number };
  /**
   * Before kickoff: the time large ("15:00") and the date in the badge ("Sat 13 Dec"), or a note
   * such as "Postponed" in its place.
   */
  kickoff?: { time: string; date: string };
  /** Live minute for the badge, e.g. "67'". */
  minute?: string;
  /** How many in the pool backed each side. Only shown after kickoff. */
  split?: { home: number; away: number; draw?: number };
  /** The viewer's pick; `null` if they didn't pick. */
  yourPick?: Pick | null;
  /** Whether the viewer's pick won. Leave out while the match is live. */
  outcome?: 'right' | 'wrong';
  /** Who changed the result and why, for `corrected`. */
  correction?: ReactNode;
  className?: string;
}

function splitSentence(
  home: string,
  away: string,
  split: { home: number; away: number; draw?: number },
): string {
  const draw = split.draw ?? 0;
  if (split.home + split.away + draw === 0) return 'No picks';
  const parts = [`${String(split.home)} backed ${home}`];
  if (draw > 0) parts.push(`${String(draw)} a draw`);
  parts.push(`${String(split.away)} ${away}`);
  return parts.join(', ');
}

/**
 * One match on the Results page (Penpot `results / results-card`): teams and score, then how the
 * pool split and whether your pick was right. Picks stay sealed until kickoff.
 */
export function ResultsCard({
  home,
  away,
  status,
  score,
  kickoff,
  minute,
  split,
  yourPick,
  outcome,
  correction,
  className,
}: ResultsCardProps) {
  const sealed = status === 'sealed';
  const notStarted = sealed || status === 'upcoming';
  const badge =
    status === 'live' ? (
      <Badge kind="danger">{minute === undefined ? 'Live' : `Live ${minute}`}</Badge>
    ) : notStarted ? (
      kickoff !== undefined && <Badge kind="neutral">{kickoff.date}</Badge>
    ) : (
      <Badge kind="neutral">FT</Badge>
    );
  const centre = notStarted
    ? (kickoff?.time ?? '')
    : score === undefined
      ? '–'
      : `${String(score.home)} – ${String(score.away)}`;
  const pickedName =
    yourPick === 'home'
      ? home.name
      : yourPick === 'away'
        ? away.name
        : yourPick === 'draw'
          ? 'Draw'
          : undefined;

  return (
    <article className={[styles.card, className].filter(Boolean).join(' ')}>
      <div className={styles.scoreRow}>
        <div className={styles.team}>
          <Shirt colour={home.colour} logo={home.logo} />
          <span className={styles.name} dir="auto">
            {home.name}
          </span>
        </div>
        <div className={styles.centre}>
          <span className={styles.score}>{centre}</span>
          {badge}
        </div>
        <div className={styles.team}>
          <Shirt colour={away.colour} logo={away.logo} />
          <span className={styles.name} dir="auto">
            {away.name}
          </span>
        </div>
      </div>

      {sealed ? (
        <p className={styles.sealed}>
          <Icon name="lock" size="sm" />
          Picks sealed until kickoff
        </p>
      ) : (
        <>
          {split !== undefined && (
            <SplitBar
              home={home}
              away={away}
              homeCount={split.home}
              awayCount={split.away}
              drawCount={split.draw}
            />
          )}
          <p className={styles.pickLine}>
            {split !== undefined && <span>{splitSentence(home.name, away.name, split)}</span>}
            {yourPick !== undefined && (
              <span
                className={[
                  styles.yourPick,
                  outcome === 'right' && styles.right,
                  (outcome === 'wrong' || yourPick === null) && styles.wrong,
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {outcome === 'right' && <Icon name="check" size="sm" />}
                {outcome === 'wrong' && <Icon name="close" size="sm" />}
                {pickedName === undefined ? 'You: no pick' : `You: ${pickedName}`}
                {outcome !== undefined && (
                  <span className={a11y.visuallyHidden}>
                    {outcome === 'right' ? ', right' : ', wrong'}
                  </span>
                )}
              </span>
            )}
          </p>
          {status === 'corrected' && (
            <p className={styles.correction}>
              <Badge kind="warning" className={styles.correctionBadge}>
                Corrected
              </Badge>
              {correction !== undefined && <span className={styles.note}>{correction}</span>}
            </p>
          )}
        </>
      )}
    </article>
  );
}
