import { Icon } from '../Icon/Icon.tsx';
import row from '../shared/row.module.css';
import styles from './ActivityItem.module.css';

import type { IconName } from '../Icon/icons.ts';

export interface ActivityItemProps {
  /** What happened, as a sentence: "Kaveh moved the Matchweek 16 deadline to Fri 19 Dec, 19:30". */
  sentence: string;
  /** When, for people: "Today, 09:12". */
  time: string;
  /** When, for machines: an ISO date-time for the `<time>` element. */
  dateTime: string;
  /** Hints at the kind of change. Defaults to a clock. */
  icon?: IconName;
  className?: string;
}

/**
 * One entry in a pool's activity log (Penpot `list / activity-item`). Every admin action is
 * logged and every player can read the log, so the wording is a plain sentence.
 */
export function ActivityItem({
  sentence,
  time,
  dateTime,
  icon = 'clock',
  className,
}: ActivityItemProps) {
  return (
    <div className={[row.row, styles.item, className].filter(Boolean).join(' ')}>
      <span className={styles.icon}>
        <Icon name={icon} />
      </span>
      <div className={row.text}>
        <p className={styles.sentence} dir="auto">
          {sentence}
        </p>
        <time className={row.detail} dateTime={dateTime}>
          {time}
        </time>
      </div>
    </div>
  );
}
