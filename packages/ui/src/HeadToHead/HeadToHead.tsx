import { Avatar } from '../Avatar/Avatar.tsx';
import a11y from '../shared/a11y.module.css';
import raised from '../shared/raised-card.module.css';
import styles from './HeadToHead.module.css';

import type { CSSProperties } from 'react';

export interface HeadToHeadStat {
  /** "Points", "Right picks". */
  label: string;
  you: number;
  them: number;
}

export interface HeadToHeadProps {
  /** Your display name, for your avatar. The card calls you "You". */
  yourName: string;
  theirName: string;
  /** What each of you won, large in the middle: "9 – 6". */
  won: { you: number; them: number };
  /** What `won` counts, e.g. "matchweeks won". */
  wonLabel: string;
  drawn: number;
  /** Season numbers side by side under the score, each with a bar split between you. */
  stats: readonly HeadToHeadStat[];
  className?: string;
}

/** How much of the bar is yours, from 0 to 1. Even when neither of you has any. */
const share = (you: number, them: number) => {
  const [mine, other] = [Math.max(0, you), Math.max(0, them)];
  return mine + other === 0 ? 0.5 : mine / (mine + other);
};

/**
 * You against another player of the league, like a match score (#597): what each of you won, then
 * your numbers side by side. You are always on the left, also on right-to-left pages.
 */
export function HeadToHead({
  yourName,
  theirName,
  won,
  wonLabel,
  drawn,
  stats,
  className,
}: HeadToHeadProps) {
  return (
    <div className={[styles.headToHead, className].filter(Boolean).join(' ')}>
      <div className={[raised.raisedCard, styles.scoreboard].join(' ')}>
        <p className={a11y.visuallyHidden}>
          {`You ${String(won.you)}, ${theirName} ${String(won.them)}, ${wonLabel}. ${String(drawn)} drawn.`}
        </p>
        <div className={styles.player} aria-hidden="true">
          <Avatar name={yourName} size="lg" you />
          <span className={styles.name}>You</span>
        </div>
        <div className={styles.result} aria-hidden="true">
          <span className={styles.score}>{`${String(won.you)} – ${String(won.them)}`}</span>
          <span className={styles.label}>{wonLabel}</span>
          <span className={styles.label}>{`${String(drawn)} drawn`}</span>
        </div>
        <div className={styles.player} aria-hidden="true">
          <Avatar name={theirName} size="lg" />
          <span className={styles.name} dir="auto">
            {theirName}
          </span>
        </div>
      </div>
      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt className={styles.label}>{stat.label}</dt>
            <dd className={styles.yours}>
              <span className={a11y.visuallyHidden}>You </span>
              {stat.you}
            </dd>
            <dd className={styles.theirs}>
              <span className={a11y.visuallyHidden}>{theirName} </span>
              {stat.them}
            </dd>
            <div
              className={styles.bar}
              style={{ '--share': share(stat.you, stat.them) } as CSSProperties}
              aria-hidden="true"
            />
          </div>
        ))}
      </dl>
    </div>
  );
}
