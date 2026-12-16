import { findImportReading } from '@kickoff/db';
import { Button, Notice } from '@kickoff/ui';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { database } from '../../../../../../lib/db.ts';
import { isCsvReading } from '../../../../../../lib/import/csv.ts';
import { parseReading, readingDetail } from '../../../../../../lib/import/view.ts';
import manage from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { removeReadingAction } from '../actions.ts';
import { loadImport } from '../admin.ts';
import styles from '../import.module.css';

import type { GridView, TableView } from '../../../../../../lib/import/view.ts';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Check what was read' };

function Grid({ data }: { readonly data: GridView }) {
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Player</th>
            {data.columns.map((match) => (
              <th key={match.key} scope="col" className={styles.match}>
                <span>{match.home}</span>
                <span className={styles.versus}>v {match.away}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.key} data-flagged={row.flagged || undefined}>
              <th scope="row" dir="auto">
                {row.name}
              </th>
              {row.cells.map((cell) => (
                <td
                  key={cell.key}
                  className={styles.cell}
                  data-flagged={cell.flagged || undefined}
                  data-marked={cell.marked || undefined}
                >
                  <span aria-hidden="true">{cell.text}</span>
                  <span className={styles.visuallyHidden}>
                    {cell.label}
                    {cell.marked ? ', marked right on the sheet' : ''}
                    {cell.flagged ? ', check this' : ''}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Table({ data }: { readonly data: TableView }) {
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.number}>
              #
            </th>
            <th scope="col">Player</th>
            <th scope="col" className={styles.number}>
              W-L
            </th>
            <th scope="col" className={styles.number}>
              Pts
            </th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.key} data-flagged={row.flagged || undefined}>
              <td className={styles.number}>{row.rank}</td>
              <th scope="row" dir="auto">
                {row.name}
              </th>
              <td className={styles.number}>{row.record}</td>
              <td className={styles.number}>{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One screenshot or CSV grid as it was read, with anything that doesn't add up pointed out. */
export default async function ReadingPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/import/[readingId]'>) {
  const { poolId, readingId } = await params;
  const { user, loaded } = await loadImport(poolId);
  if (!z.uuid().safeParse(readingId).success) notFound();
  const saved = await findImportReading(database().db, poolId, readingId);
  if (!saved) notFound();
  const fromCsv = isCsvReading(saved.fingerprint);
  const detail = readingDetail(saved.id, parseReading(saved.reading), { fromCsv });
  const { notes } = detail;

  return (
    <ManageShell
      user={user}
      {...loaded}
      back={{
        title: fromCsv ? 'Check a picks grid' : 'Check a screenshot',
        href: `/leagues/${poolId}/manage/import`,
        to: 'Import',
      }}
    >
      <section className={manage.section} aria-labelledby="reading">
        <h2 id="reading" className={styles.heading}>
          {detail.row.title}
        </h2>
        <p className={manage.note}>{detail.row.detail}</p>
      </section>

      {notes.length > 0 && (
        <Notice kind="warning">
          <ul className={styles.notes}>
            {notes.map((note) => (
              <li key={note.key}>{note.text}</li>
            ))}
          </ul>
        </Notice>
      )}

      {detail.data?.kind === 'picks_grid' && <Grid data={detail.data} />}
      {detail.data?.kind === 'standings' && <Table data={detail.data} />}
      {detail.data?.kind === 'picks_grid' && (
        <p className={manage.note}>
          H home, A away, D draw, – no pick. Green cells were marked right on the old sheet; the
          results themselves come from the fixtures feed.
        </p>
      )}

      <form action={removeReadingAction.bind(null, poolId, saved.id)}>
        <Button type="submit" kind="outline" fullWidth>
          {fromCsv ? 'Remove this picks grid' : 'Remove this screenshot'}
        </Button>
      </form>
    </ManageShell>
  );
}
