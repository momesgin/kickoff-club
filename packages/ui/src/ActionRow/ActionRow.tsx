import { Avatar } from '../Avatar/Avatar.tsx';
import row from '../shared/row.module.css';
import styles from './ActionRow.module.css';

import type { ReactNode } from 'react';

export interface ActionRowProps {
  /** The player the action is about. */
  name: string;
  /** "Opened the app yesterday", "Reminded just now", "New player". */
  detail: string;
  /**
   * One or two buttons (Penpot `Action`: remind, sent, approve). Name them with the player too,
   * e.g. `aria-label="Remind Michael"`, since a list of "Remind" buttons all sound the same.
   */
  actions: ReactNode;
  className?: string;
}

/** A player with something for the admin to do: remind, approve or decline (Penpot `list / action-row`). */
export function ActionRow({ name, detail, actions, className }: ActionRowProps) {
  return (
    <div className={[row.row, styles.actionRow, className].filter(Boolean).join(' ')}>
      <Avatar name={name} />
      <div className={row.text}>
        <span className={row.title} dir="auto">
          {name}
        </span>
        <span className={row.detail}>{detail}</span>
      </div>
      <div className={styles.actions}>{actions}</div>
    </div>
  );
}
