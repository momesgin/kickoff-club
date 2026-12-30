import { listImportReadings, loadImportContext } from '@kickoff/db';
import { Notice, SettingsRow } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { database } from '../../../../../../lib/db.ts';
import { poolPlan, reviewView } from '../../../../../../lib/import/review.ts';
import { parseReading, readingNotes } from '../../../../../../lib/import/view.ts';
import manage from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { saveImportAction } from '../actions.ts';
import { loadImport } from '../admin.ts';
import styles from '../import.module.css';
import { ReviewForm } from './ReviewForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Check the import' };

/**
 * Check the import (Penpot `phone / import-review`): the one check before saving (#675). It shows
 * what may be read wrong, who each name is and their starting points (#444), from a table or added
 * up from picks grids. Saving sets the starting points, adds the players who aren't on the app yet,
 * and works the table out again. Once a home/away league has started, a table sets everyone's
 * total instead (#671).
 */
export default async function ReviewPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/import/review'>) {
  const { poolId } = await params;
  const { user, loaded } = await loadImport(poolId);
  const { db } = database();
  const [context, readings] = await Promise.all([
    loadImportContext(db, poolId),
    listImportReadings(db, poolId),
  ]);
  if (!context) notFound();
  const plan = poolPlan(context, readings);
  const view = reviewView(plan, context.players, loaded.pool.roundLabel, context.mode);
  const notes = [
    ...readingNotes(
      readings.map((row) => parseReading(row.reading)),
      view.save === null ? 'none' : plan.source,
    ),
    ...view.notes,
  ];

  return (
    <ManageShell
      user={user}
      {...loaded}
      back={{ title: 'Check the import', href: `/leagues/${poolId}/manage/import`, to: 'Import' }}
    >
      <h2 className={styles.heading}>Check the import</h2>

      {notes.length > 0 && (
        <Notice kind="warning">
          <ul className={styles.notes}>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Notice>
      )}

      {context.mode === 'locked' ? (
        <Notice kind="info">
          {`Picks for this league’s first ${loaded.pool.roundLabel.toLocaleLowerCase('en-GB')} have closed, so the app counts the points from here. Old results and starting points are now locked.`}
        </Notice>
      ) : (
        <>
          {plan.source === 'picks' && context.mode === 'starting' && (
            <section className={manage.section} aria-labelledby="rounds">
              <h3 id="rounds" className={manage.overline}>
                {`${loaded.pool.roundLabel}s found`}
              </h3>
              <div className={manage.list}>
                {view.rounds.map((round) => (
                  <SettingsRow key={round.key} label={round.label} hint={round.hint} />
                ))}
              </div>
            </section>
          )}
          {view.save === null ? (
            <p className={manage.note}>
              {context.mode === 'totals'
                ? 'Add a screenshot of the latest table. This league has started, so the app counts the picks itself.'
                : 'No names found yet. Add a screenshot of your old table, or of the picks grids.'}
            </p>
          ) : (
            <ReviewForm
              names={view.names}
              save={view.save}
              totals={context.mode === 'totals'}
              saveAction={saveImportAction.bind(null, poolId)}
            />
          )}
        </>
      )}
    </ManageShell>
  );
}
