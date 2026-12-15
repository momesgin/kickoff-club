import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
import { PlainLink } from '../shared/link.tsx';
import row from '../shared/row.module.css';
import styles from './PoolRow.module.css';

import type { PoolLogoProps } from '../PoolLogo/PoolLogo.tsx';
import type { LinkComponent } from '../shared/link.tsx';

export interface PoolRowProps {
  name: string;
  /** "Premier League · 3rd of 8 · all 10 picked". */
  meta: string;
  href: string;
  /** The pool's logo: its picture or default trophy. Without it, the name's first letter shows. */
  logo?: PoolLogoProps;
  /** Shows the Admin badge (Penpot `Role=admin`). */
  admin?: boolean;
  /** Dimmed, for a pool whose season is over (#412). */
  finished?: boolean;
  linkAs?: LinkComponent;
  className?: string;
}

/** A pool in the "All pools" list (Penpot `list / pool-row`): the whole row is one link. */
export function PoolRow({
  name,
  meta,
  href,
  admin = false,
  finished = false,
  logo,
  linkAs: Link = PlainLink,
  className,
}: PoolRowProps) {
  // First letter as the tile; Array.from keeps a letter made of two UTF-16 units whole.
  const initial = (Array.from(name.trim())[0] ?? '').toLocaleUpperCase();

  return (
    <Link
      href={href}
      className={[row.row, styles.poolRow, finished && styles.finished, className]
        .filter(Boolean)
        .join(' ')}
    >
      <span className={styles.tile} aria-hidden="true">
        {logo ? <PoolLogo {...logo} /> : initial}
      </span>
      <span className={row.text}>
        <span className={row.title} dir="auto">
          {name}
        </span>
        <span className={row.detail}>{meta}</span>
      </span>
      {admin && (
        <Badge kind="strong" className={row.end}>
          Admin
        </Badge>
      )}
      <Icon name="chevron-right" className={row.end} />
    </Link>
  );
}
