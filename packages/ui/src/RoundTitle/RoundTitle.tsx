import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { PlainLink } from '../shared/link.tsx';
import styles from './RoundTitle.module.css';

import type { LinkComponent } from '../shared/link.tsx';
import type { ReactNode, Ref } from 'react';

/**
 * `sealed`: picks still hidden (before the deadline). `live`: a match being played. `ongoing`: no
 * match on now, but some still to come.
 */
export type RoundState = 'sealed' | 'live' | 'ongoing' | 'final';

const states = {
  sealed: { kind: 'warning', label: 'Sealed' },
  live: { kind: 'danger', label: 'Live' },
  ongoing: { kind: 'strong', label: 'In progress' },
  final: { kind: 'neutral', label: 'Finished' },
} as const;

/** A neighbouring round: where its arrow goes, and what screen readers call it. */
export interface RoundLink {
  href: string;
  /** "Matchweek 13". */
  label: string;
}

export interface RoundTitleProps {
  /** "Matchweek 14". */
  title: string;
  state: RoundState;
  /** Override the badge text, for translations. */
  stateLabel?: string;
  /** Shown next to the state badge, e.g. a button that explains it. */
  stateInfo?: ReactNode;
  previous?: RoundLink;
  next?: RoundLink;
  /** Opens the list of rounds. Without it the title is plain text. */
  onOpen?: () => void;
  /** Whether that list is open, so screen readers hear "expanded". */
  expanded?: boolean;
  /** The title button, for anchoring the list to it on wide screens. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** Renders links. Pass `next/link` in the app; defaults to a plain `<a>`. */
  linkAs?: LinkComponent;
  className?: string;
}

/**
 * The round heading on Results (Penpot `header / matchweek-title`): arrows to the rounds either
 * side, the round's name (a button that opens the list of rounds) and its state under it. Text takes the
 * colour around it, so it works on the dark header on phones and on the page on desktop.
 */
export function RoundTitle({
  title,
  state,
  stateLabel,
  stateInfo,
  previous,
  next,
  onOpen,
  expanded = false,
  buttonRef,
  linkAs: Link = PlainLink,
  className,
}: RoundTitleProps) {
  const badge = states[state];
  const arrow = (link: RoundLink | undefined, direction: 'previous' | 'next') => {
    const icon = direction === 'previous' ? 'chevron-left' : 'chevron-right';
    const classes = [styles.arrow, styles[direction]].join(' ');
    if (link === undefined) {
      // Keeps the title in place at the first and last round.
      return <span className={[classes, styles.placeholder].join(' ')} aria-hidden="true" />;
    }
    return (
      <Link href={link.href} className={classes}>
        <Icon name={icon} className={styles.arrowIcon} />
        <span className={a11y.visuallyHidden}>
          {direction === 'previous' ? 'Previous' : 'Next'}: {link.label}
        </span>
      </Link>
    );
  };

  return (
    <div className={[styles.roundTitle, className].filter(Boolean).join(' ')}>
      {arrow(previous, 'previous')}
      <div className={styles.middle}>
        <h2 className={styles.heading}>
          {onOpen === undefined ? (
            <span className={styles.title}>{title}</span>
          ) : (
            <button
              ref={buttonRef}
              type="button"
              className={[styles.title, styles.button].join(' ')}
              aria-haspopup="dialog"
              aria-expanded={expanded}
              onClick={onOpen}
            >
              {title}
              <Icon name="chevron-down" className={styles.chevron} />
            </button>
          )}
        </h2>
        <div className={styles.stateRow}>
          <Badge kind={badge.kind} className={styles.state}>
            {stateLabel ?? badge.label}
          </Badge>
          {stateInfo}
        </div>
      </div>
      {arrow(next, 'next')}
    </div>
  );
}
