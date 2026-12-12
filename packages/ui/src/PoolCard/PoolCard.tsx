import { Badge } from '../Badge/Badge.tsx';
import { Button } from '../Button/Button.tsx';
import { Logo } from '../Logo/Logo.tsx';
import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
import styles from './PoolCard.module.css';

import type { PoolLogoProps } from '../PoolLogo/PoolLogo.tsx';

export interface PoolStat {
  value: string;
  label: string;
}

export interface PoolCardProps {
  name: string;
  /** Competition, season and size: "Premier League 2026/27 · 12 players". */
  meta: string;
  /** Shows the Admin badge (admins and co-admins). */
  admin?: boolean;
  /** Up to three headline numbers: rank, points, picks made. */
  stats?: readonly PoolStat[];
  /** The one thing to do next, e.g. "Finish your picks · 1d 16h left". */
  action?: { label: string; href: string };
  /** The pool's logo: its picture or default trophy. Without it, the Kickoff Club mark shows. */
  logo?: PoolLogoProps;
  /** Heading level for the pool name, to fit the page outline. */
  headingLevel?: 2 | 3;
  className?: string;
}

/** A pool on the home page (Penpot `card / pool-card`): who, where you stand, what's next. */
export function PoolCard({
  name,
  meta,
  admin = false,
  stats,
  action,
  logo,
  headingLevel = 2,
  className,
}: PoolCardProps) {
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3';

  return (
    <article className={[styles.card, className].filter(Boolean).join(' ')}>
      <div className={styles.top}>
        <span className={styles.tile} aria-hidden="true">
          {logo ? <PoolLogo {...logo} /> : <Logo className={styles.logo} />}
        </span>
        <div className={styles.text}>
          <Heading className={styles.name} dir="auto">
            {name}
          </Heading>
          <p className={styles.meta}>{meta}</p>
        </div>
        {admin && (
          <Badge kind="strong" className={styles.badge}>
            Admin
          </Badge>
        )}
      </div>
      {stats !== undefined && stats.length > 0 && (
        <dl className={styles.stats}>
          {stats.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <dt className={styles.statLabel}>{stat.label}</dt>
              <dd className={styles.statValue}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {action && (
        <Button href={action.href} kind="secondary" fullWidth>
          {action.label}
        </Button>
      )}
    </article>
  );
}
