import { listImportReadings, monthlyAiSpend } from '@kickoff/db';
import { buttonClassName, FileRow, Notice } from '@kickoff/ui';
import Link from 'next/link';

import { database } from '../../../../../lib/db.ts';
import { formatCents, POOL_MONTHLY_CENTS } from '../../../../../lib/import/budget.ts';
import { isCsvReading } from '../../../../../lib/import/csv.ts';
import { parseReading, readingRow } from '../../../../../lib/import/view.ts';
import manage from '../manage.module.css';
import { ManageShell } from '../ManageShell.tsx';
import { readCsvAction, readScreenshotAction } from './actions.ts';
import { loadImport } from './admin.ts';
import styles from './import.module.css';
import { Uploader } from './Uploader.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Import old results' };

const count = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : null;

/** "Saved 140 picks and 2 imported players." after a save, from the redirect's query. */
const savedNote = (
  picks: string | string[] | undefined,
  players: string | string[] | undefined,
) => {
  const saved = count(picks);
  if (saved === null) return null;
  const added = count(players) ?? 0;
  const pickText = `${String(saved)} ${saved === 1 ? 'pick' : 'picks'}`;
  return added > 0
    ? `Saved ${pickText} and ${String(added)} imported ${added === 1 ? 'player' : 'players'}.`
    : `Saved ${pickText}.`;
};

/**
 * Import old results (Penpot `phone / import-screenshots`): upload screenshots of the old sheet,
 * or a CSV export of it (#45), and see each one read. Admin only, and only with a Claude API key set.
 */
export default async function ImportPage({
  params,
  searchParams,
}: PageProps<'/pools/[poolId]/manage/import'>) {
  const { poolId } = await params;
  const { saved: savedPicks, added } = await searchParams;
  const { user, loaded } = await loadImport(poolId);
  const { db } = database();
  const [saved, spent] = await Promise.all([
    listImportReadings(db, poolId),
    monthlyAiSpend(db, poolId, new Date()),
  ]);
  // Newest first, as they were added.
  const rows = saved
    .map((row) =>
      readingRow(row.id, parseReading(row.reading), {
        fromCsv: isCsvReading(row.fingerprint),
      }),
    )
    .reverse();
  const toCheck = rows.filter((row) => row.status === 'check').length;
  const grids = saved.filter((row) => parseReading(row.reading)?.kind === 'picks_grid').length;
  const done = savedNote(savedPicks, added);

  return (
    <ManageShell
      user={user}
      {...loaded}
      back={{
        title: 'Import old results',
        href: `/pools/${poolId}/manage/settings`,
        to: 'Settings',
      }}
    >
      {done && (
        <Notice kind="info" icon="check" live>
          {done}{' '}
          <Link href={`/pools/${poolId}/table`} className={manage.textLink}>
            See the table
          </Link>
        </Notice>
      )}
      <section className={manage.section} aria-labelledby="import">
        <h2 id="import" className={styles.heading}>
          Import old results
        </h2>
        <Uploader
          readImage={readScreenshotAction.bind(null, poolId)}
          readCsv={readCsvAction.bind(null, poolId)}
        />
      </section>

      {rows.length > 0 && (
        <section className={manage.section} aria-labelledby="read">
          <div className={manage.sectionHead}>
            <h2 id="read" className={manage.overline}>
              {rows.length === 1 ? '1 item' : `${String(rows.length)} items`}
            </h2>
            {toCheck > 0 && <span className={manage.note}>{String(toCheck)} to check</span>}
          </div>
          <ul className={manage.list}>
            {rows.map((row) => (
              <li key={row.id}>
                <Link href={`/pools/${poolId}/manage/import/${row.id}`} className={styles.rowLink}>
                  <FileRow title={row.title} detail={row.detail} status={row.status} />
                </Link>
              </li>
            ))}
          </ul>
          {grids > 0 && (
            <Link
              href={`/pools/${poolId}/manage/import/review`}
              className={buttonClassName({ kind: 'secondary', fullWidth: true })}
            >
              Check and save
            </Link>
          )}
        </section>
      )}

      <p className={manage.note}>
        Screenshots and CSV files are read by Claude, about 0.2¢ an image and less for most CSV
        files. We keep what was read, never the files. This pool has used {formatCents(spent.pool)}{' '}
        of its {`$${(POOL_MONTHLY_CENTS / 100).toFixed(2)}`} this month.
      </p>
    </ManageShell>
  );
}
