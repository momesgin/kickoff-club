import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
import { PlainLink } from '../shared/link.tsx';
import row from '../shared/row.module.css';
import styles from './PoolRow.module.css';

import type { PoolLogoProps } from '../PoolLogo/PoolLogo.tsx';
import type { LinkComponent } from '../shared/link.tsx';
import type { ReactNode, Ref } from 'react';

export interface PoolRowProps {
  name: string;
  /** "Premier League · 3rd of 8 · all 10 picked". */
  meta: string;
  /** Where the row goes. Left out for a league you're not in yet, which shows `action` instead. */
  href?: string;
  /**
   * A control at the end of a row with no link, such as Join on a public league from search
   * (#530).
   */
  action?: ReactNode;
  /** The pool's logo: its picture or default trophy. Without it, the name's first letter shows. */
  logo?: PoolLogoProps;
  /** Shows the Admin badge (Penpot `Role=admin`). */
  admin?: boolean;
  /** Who can join, as a small badge before the meta (#528): a lock for private, a globe for public. */
  access?: 'private' | 'public';
  /**
   * Adds a ⋮ button at the end, in place of the chevron, that calls this (the pool's menu on Your
   * pools). The row's name and meta stay one link.
   */
  onOptions?: () => void;
  /** Whether that menu is open, so screen readers hear "expanded". */
  optionsOpen?: boolean;
  /** The ⋮ button, for anchoring the menu to it on wide screens. */
  optionsRef?: Ref<HTMLButtonElement>;
  /**
   * More under the name and meta, the card's full width, e.g. the player's place and points in
   * the league grid on wide screens (#556). It is part of the row's link, when it has one.
   */
  footer?: ReactNode;
  linkAs?: LinkComponent;
  className?: string;
}

/**
 * A pool in the "All pools" list (Penpot `list / pool-row`): the whole row is one link, or, with
 * `onOptions`, one link and a ⋮ button for the pool's menu.
 */
export function PoolRow({
  name,
  meta,
  href,
  admin = false,
  access,
  action,
  logo,
  onOptions,
  optionsOpen,
  optionsRef,
  footer,
  linkAs: Link = PlainLink,
  className,
}: PoolRowProps) {
  // First letter as the tile; Array.from keeps a letter made of two UTF-16 units whole.
  const initial = (Array.from(name.trim())[0] ?? '').toLocaleUpperCase();

  const content = (
    <>
      <span className={styles.tile} aria-hidden="true">
        {logo ? <PoolLogo {...logo} /> : initial}
      </span>
      <span className={[row.text, styles.text].join(' ')}>
        <span className={row.title} dir="auto">
          {name}
        </span>
        {access ? (
          <span className={styles.metaLine}>
            <Badge kind="neutral" className={styles.access}>
              <Icon name={access === 'public' ? 'globe' : 'lock'} size="sm" />
              {access === 'public' ? 'Public' : 'Private'}
            </Badge>
            <span className={row.detail}>{meta}</span>
          </span>
        ) : (
          <span className={row.detail}>{meta}</span>
        )}
      </span>
      {admin && (
        <Badge kind="strong" className={row.end}>
          Admin
        </Badge>
      )}
    </>
  );
  const classes = (...extra: (string | undefined)[]) =>
    [row.row, styles.poolRow, footer !== undefined && styles.withFooter, ...extra, className]
      .filter(Boolean)
      .join(' ');
  const end = footer !== undefined && <span className={styles.footer}>{footer}</span>;

  if (href === undefined) {
    return (
      <div className={classes(styles.static)}>
        {content}
        {action !== undefined && <span className={row.end}>{action}</span>}
        {end}
      </div>
    );
  }
  if (!onOptions) {
    return (
      <Link href={href} className={classes()}>
        {content}
        <Icon name="chevron-right" className={row.end} />
        {end}
      </Link>
    );
  }
  // A button can't sit inside a link, so the link covers the row and the button sits on top.
  return (
    <div className={classes(styles.withOptions)}>
      <Link href={href} className={styles.link}>
        {content}
      </Link>
      <button
        ref={optionsRef}
        type="button"
        className={styles.options}
        aria-haspopup="dialog"
        aria-expanded={optionsOpen}
        aria-label={`Options for ${name}`}
        onClick={onOptions}
      >
        <Icon name="more-vertical" />
      </button>
      {end}
    </div>
  );
}
