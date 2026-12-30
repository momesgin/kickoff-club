import { Avatar } from '../Avatar/Avatar.tsx';
import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import row from '../shared/row.module.css';
import styles from './MemberRow.module.css';

import type { Ref } from 'react';

/**
 * The Penpot `Kind`. `placeholder` is a player imported from the old spreadsheet who hasn't
 * joined yet; `left` keeps their past points.
 */
export type MemberKind = 'player' | 'co-admin' | 'placeholder' | 'left';

export interface MemberRowProps {
  name: string;
  /** "Joined 22 Aug", "Imported, not joined yet", "Left on 3 Nov · past points kept". */
  meta: string;
  kind?: MemberKind;
  /** The signed-in player's own row. */
  you?: boolean;
  /** Opens the member's options sheet. Leave out to show no ⋮ button (players see no menu). */
  onOptions?: () => void;
  /** Whether that sheet is open, so screen readers hear "expanded". */
  optionsOpen?: boolean;
  /** The ⋮ button, for anchoring the sheet to it on wide screens. */
  optionsRef?: Ref<HTMLButtonElement>;
  className?: string;
}

const badges: Partial<Record<MemberKind, { label: string; kind: 'strong' | 'neutral' }>> = {
  'co-admin': { label: 'Co-admin', kind: 'strong' },
  placeholder: { label: 'Imported', kind: 'neutral' },
  left: { label: 'Left', kind: 'neutral' },
};

/** A pool member in Manage › Members (Penpot `list / member-row`). */
export function MemberRow({
  name,
  meta,
  kind = 'player',
  you = false,
  onOptions,
  optionsOpen,
  optionsRef,
  className,
}: MemberRowProps) {
  const badge = badges[kind];

  return (
    <div className={[row.row, kind === 'left' && styles.left, className].filter(Boolean).join(' ')}>
      <Avatar name={name} you={you} />
      <div className={row.text}>
        <span className={[row.title, styles.name].join(' ')} dir="auto">
          {name}
          {you && <span className={styles.youTag}> (you)</span>}
        </span>
        <span className={row.detail}>{meta}</span>
      </div>
      {badge && (
        <Badge kind={badge.kind} className={row.end}>
          {badge.label}
        </Badge>
      )}
      {onOptions && (
        <button
          ref={optionsRef}
          type="button"
          className={styles.options}
          onClick={onOptions}
          aria-haspopup="dialog"
          aria-expanded={optionsOpen}
          aria-label={`Options for ${name}`}
        >
          <Icon name="more-vertical" />
        </button>
      )}
    </div>
  );
}
