import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import row from '../shared/row.module.css';
import styles from './FileRow.module.css';

/** The Penpot `Status`: still reading, read cleanly, or read with cells to check. */
export type FileStatus = 'reading' | 'read' | 'check';

export interface FileRowProps {
  /** What the file turned out to be: "Matchweek 14 picks". */
  title: string;
  /** "Reading the grid…", "10 players read", "10 players × 10 matches · 1 cell to check". */
  detail: string;
  status: FileStatus;
  /** A preview of the uploaded screenshot. Leave out for CSV files. */
  thumbnailUrl?: string;
  className?: string;
}

const statusBadge = {
  reading: { label: 'Reading', kind: 'neutral' },
  read: { label: 'Read', kind: 'success' },
  check: { label: 'Check', kind: 'warning' },
} as const;

/** An uploaded screenshot or CSV during import (Penpot `list / file-row`). */
export function FileRow({ title, detail, status, thumbnailUrl, className }: FileRowProps) {
  const badge = statusBadge[status];
  const thumbnailClass = [styles.thumbnail, status === 'reading' && styles.reading]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={[row.row, styles.fileRow, className].filter(Boolean).join(' ')}
      aria-busy={status === 'reading'}
    >
      {thumbnailUrl ? (
        <img className={thumbnailClass} src={thumbnailUrl} alt="" />
      ) : (
        <span className={[thumbnailClass, styles.placeholder].join(' ')} aria-hidden="true">
          <Icon name="file" />
        </span>
      )}
      <div className={row.text}>
        <span className={row.title} dir="auto">
          {title}
        </span>
        <span className={row.detail}>{detail}</span>
      </div>
      <Badge kind={badge.kind} className={row.end}>
        {badge.label}
      </Badge>
    </div>
  );
}
