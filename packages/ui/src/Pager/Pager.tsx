import { Icon } from '../Icon/Icon.tsx';
import { PlainLink } from '../shared/link.tsx';
import styles from './Pager.module.css';

import type { LinkComponent } from '../shared/link.tsx';

export interface PagerProps {
  /** Where the rows are, e.g. "51–100 of 1,240 players". */
  label: string;
  /** The page before; leave out on the first page. */
  previous?: string;
  /** The page after; leave out on the last page. */
  next?: string;
  /** Names the controls for screen readers, e.g. "Table pages". */
  'aria-label'?: string;
  /** Renders links. Pass `next/link` in the app; defaults to a plain `<a>`. */
  linkAs?: LinkComponent;
  className?: string;
}

/**
 * Previous and Next under a long table or list (#449), with where the rows are between them.
 * Each is a link, so a page can be shared and the browser's Back button works. At either end the
 * missing control keeps its space, hidden, so the label and the other control don't move.
 */
export function Pager({
  label,
  previous,
  next,
  'aria-label': ariaLabel = 'Pages',
  linkAs: Link = PlainLink,
  className,
}: PagerProps) {
  const control = (href: string | undefined, direction: 'previous' | 'next') => {
    const content =
      direction === 'previous' ? (
        <>
          <Icon name="chevron-left" />
          Previous
        </>
      ) : (
        <>
          Next
          <Icon name="chevron-right" />
        </>
      );
    if (href === undefined) {
      return (
        <span className={[styles.control, styles.empty].join(' ')} aria-hidden="true">
          {content}
        </span>
      );
    }
    return (
      <Link href={href} className={styles.control}>
        {content}
      </Link>
    );
  };

  return (
    <nav className={[styles.pager, className].filter(Boolean).join(' ')} aria-label={ariaLabel}>
      {control(previous, 'previous')}
      <p className={styles.label}>{label}</p>
      {control(next, 'next')}
    </nav>
  );
}
