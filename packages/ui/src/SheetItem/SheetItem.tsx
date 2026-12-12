import { Icon } from '../Icon/Icon.tsx';
import { PlainLink } from '../shared/link.tsx';
import styles from './SheetItem.module.css';

import type { LinkComponent } from '../shared/link.tsx';
import type { ReactNode } from 'react';

interface CommonProps {
  children: ReactNode;
  /** A second, quieter line, e.g. "Won by Kaveh · you 8 of 10" under a round's name. */
  detail?: ReactNode;
  /** Shown before the label, e.g. a pool's logo. Decoration: the label still names the row. */
  leading?: ReactNode;
  /** The current choice (e.g. the pool you're in): shows a check and is announced as current. */
  current?: boolean;
  /** `danger` for destructive actions such as Remove from pool. */
  kind?: 'default' | 'danger';
  className?: string;
}

export interface SheetLinkItemProps extends CommonProps {
  /** Goes somewhere: rendered as a link. */
  href: string;
  linkAs?: LinkComponent;
  onClick?: never;
}

export interface SheetButtonItemProps extends CommonProps {
  /** Does something here: rendered as a button. */
  onClick: () => void;
  href?: never;
}

export type SheetItemProps = SheetLinkItemProps | SheetButtonItemProps;

/**
 * One row in a sheet or dropdown (Penpot `list / sheet-item`): a label, and a check on the current
 * choice. A link when it navigates (switching pool), a button when it acts (Make co-admin).
 */
export function SheetItem(props: SheetItemProps) {
  const { children, detail, leading, current = false, kind = 'default', className } = props;
  const classes = [styles.item, kind === 'danger' && styles.danger, className]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      {leading !== undefined && (
        <span className={styles.leading} aria-hidden="true">
          {leading}
        </span>
      )}
      <span className={styles.label} dir="auto">
        {children}
        {detail !== undefined && <span className={styles.detail}>{detail}</span>}
      </span>
      {current && <Icon name="check" className={styles.check} />}
    </>
  );

  if (props.href !== undefined) {
    const Link = props.linkAs ?? PlainLink;
    return (
      <Link href={props.href} className={classes} aria-current={current ? 'page' : undefined}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      aria-current={current ? 'true' : undefined}
      onClick={props.onClick}
    >
      {content}
    </button>
  );
}
