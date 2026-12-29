import { findImportMode, listImportReadings } from '@kickoff/db';
import { buttonClassName, FileRow, Notice } from '@kickoff/ui';
import Link from 'next/link';

import { database } from '../../../../../lib/db.ts';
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

/** "Saved starting points for 12 players. 2 of them aren't on the app yet." after a save. */
const savedNote = (
  players: string | string[] | undefined,
  added: string | string[] | undefined,
) => {
  const saved = count(players);
  if (saved === null) return null;
  const newOnes = count(added) ?? 0;
  const text = `Saved starting points for ${String(saved)} ${saved === 1 ? 'player' : 'players'}.`;
  if (newOnes === 0) return text;
  if (newOnes === saved)
    return `${text} ${saved === 1 ? 'They aren’t' : 'None of them are'} on the app yet.`;
  return `${text} ${String(newOnes)} of them ${newOnes === 1 ? 'isn’t' : 'aren’t'} on the app yet.`;
};

/**
 * Import old results (Penpot `phone / import-screenshots`): upload screenshots of the old sheet's
 * table or picks, or a CSV export of it (#45), and see each one read. The review turns them into
 * starting points (#444). Admin only, only with a Claude API key set, and only until the pool's
 * first counted round locks. After that, a home/away league can still import tables, as totals
 * (#671).
 */
export default async function ImportPage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/manage/import'>) {
  const { poolId } = await params;
  const { players, added } = await searchParams;
  const { user, loaded } = await loadImport(poolId);
  const { db } = database();
  const [saved, mode] = await Promise.all([
    listImportReadings(db, poolId),
    findImportMode(db, poolId),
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
  const usable = saved.some((row) => {
    const kind = parseReading(row.reading)?.kind;
    return kind === 'picks_grid' || kind === 'standings';
  });
  const done = savedNote(players, added);

  return (
    <ManageShell
      user={user}
      {...loaded}
      back={{
        title: 'Import old results',
        href: `/leagues/${poolId}/manage/settings`,
        to: 'Settings',
      }}
    >
      {done && (
        <Notice kind="info" icon="check" live>
          {done}{' '}
          <Link href={`/leagues/${poolId}/table`} className={manage.textLink}>
            See the table
          </Link>
        </Notice>
      )}
      <section className={manage.section} aria-labelledby="import">
        <h2 id="import" className={styles.heading}>
          Import old results
        </h2>
        {mode === 'locked' ? (
          <Notice kind="info">
            {`Picks for this league’s first ${loaded.pool.roundLabel.toLocaleLowerCase('en-GB')} have closed, so the app counts the points from here. Old results and starting points are now locked.`}
          </Notice>
        ) : (
          <>
            <p className={manage.note}>
              {mode === 'totals'
                ? 'Add the latest table. Each player’s total becomes what the table says, and later results add to it. Use a table that counts every finished match.'
                : 'Add your old table, or the picks grids for the rounds before this league starts on the app. They become starting points.'}
            </p>
            <Uploader
              readImage={readScreenshotAction.bind(null, poolId)}
              readCsv={readCsvAction.bind(null, poolId)}
            />
          </>
        )}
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
                <Link
                  href={`/leagues/${poolId}/manage/import/${row.id}`}
                  className={styles.rowLink}
                >
                  <FileRow title={row.title} detail={row.detail} status={row.status} />
                </Link>
              </li>
            ))}
          </ul>
          {usable && mode !== 'locked' && (
            <Link
              href={`/leagues/${poolId}/manage/import/review`}
              className={buttonClassName({ kind: 'secondary', fullWidth: true })}
            >
              Check and save
            </Link>
          )}
        </section>
      )}

      <p className={manage.note}>We keep what Claude read, never the files.</p>
    </ManageShell>
  );
}
