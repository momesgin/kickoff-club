import { listImportReadings, loadImportContext } from '@kickoff/db';
import { Button, Notice, SettingsRow } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { database } from '../../../../../../lib/db.ts';
import { poolPlan, poolTableNotes, reviewView } from '../../../../../../lib/import/review.ts';
import manage from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { saveImportAction } from '../actions.ts';
import { loadImport } from '../admin.ts';
import styles from '../import.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Check the import' };

/**
 * Check the import (Penpot `phone / import-review`): the matchweeks the screenshots fill, and who
 * each name is. Saving writes the picks and works the table out again.
 */
export default async function ReviewPage({
  params,
}: PageProps<'/pools/[poolId]/manage/import/review'>) {
  const { poolId } = await params;
  const { user, loaded } = await loadImport(poolId);
  const { db } = database();
  const [context, readings] = await Promise.all([
    loadImportContext(db, poolId),
    listImportReadings(db, poolId),
  ]);
  if (!context) notFound();
  const plan = poolPlan(context, readings);
  const view = reviewView(plan, context.players, loaded.pool.roundLabel);
  const tables = poolTableNotes(context, readings, plan, loaded.pool.roundLabel);

  return (
    <ManageShell
      user={user}
      {...loaded}
      active="settings"
      back={{ title: 'Check the import', href: `/pools/${poolId}/manage/import`, to: 'Import' }}
    >
      <h2 className={styles.heading}>Check the import</h2>

      {view.notes.length > 0 && (
        <Notice kind="warning">
          <ul className={styles.notes}>
            {view.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Notice>
      )}

      {tables && (
        <Notice kind={tables.kind} icon={tables.kind === 'info' ? 'table' : 'info'}>
          <p className={styles.tableTitle}>{tables.title}</p>
          {tables.lines.length > 0 && (
            <ul className={styles.notes}>
              {tables.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </Notice>
      )}

      <section className={manage.section} aria-labelledby="rounds">
        <h3 id="rounds" className={manage.overline}>
          {`${loaded.pool.roundLabel}s found`}
        </h3>
        {view.rounds.length > 0 ? (
          <div className={manage.list}>
            {view.rounds.map((round) => (
              <SettingsRow key={round.key} label={round.label} hint={round.hint} />
            ))}
          </div>
        ) : (
          <p className={manage.note}>
            No picks grid matched this season’s fixtures yet. Add screenshots of the picks grids.
          </p>
        )}
      </section>

      {view.save !== null && (
        <form action={saveImportAction.bind(null, poolId)} className={manage.section}>
          <h3 className={manage.overline}>From screenshot → player</h3>
          <ul className={manage.list}>
            {view.names.map((name) => (
              <li key={name.key} className={styles.nameRow}>
                <label htmlFor={name.field} className={styles.nameText}>
                  <span className={styles.nameWritten} dir="auto">
                    {name.written}
                  </span>
                  <span className={manage.note}>{name.detail}</span>
                </label>
                <select
                  id={name.field}
                  name={name.field}
                  defaultValue={name.chosen}
                  className={styles.select}
                >
                  {name.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <p className={manage.note}>
            Players who haven’t joined yet get an imported row. When they join, you can merge them
            in Manage › Members and they keep their points. Picks a player already made in the app
            are never replaced.
          </p>
          <Button type="submit" kind="secondary" fullWidth>
            {view.save}
          </Button>
        </form>
      )}
    </ManageShell>
  );
}
