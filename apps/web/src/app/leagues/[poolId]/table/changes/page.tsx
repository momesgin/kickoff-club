import { listPoolActivity } from '@kickoff/db';
import { ActivityItem, EmptyState } from '@kickoff/ui';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { activityDays, pointChangeKinds } from '../../../../../lib/pools/activity.ts';
import { poolHref } from '../../../../../lib/pools/current.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import { SubPageHeader } from '../../../../_pool/SubPageHeader.tsx';
import styles from './changes.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Admin changes to the table' };

/**
 * Every admin action that changed the table, for everyone in the pool (#301): imports, starting
 * points, and players who aren’t on the app yet being added, deleted or merged. Newest first, by day.
 */
export default async function TableChangesPage({
  params,
}: PageProps<'/leagues/[poolId]/table/changes'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  const entries = await listPoolActivity(database().db, pool.poolId, {
    kinds: pointChangeKinds,
    limit: 500,
  });
  const days = activityDays(entries, user.timeZone, new Date());

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title="Admin changes to the table"
        backHref={poolHref(pool.poolId, 'table')}
        backLabel="Back to Table"
        active="leagues"
      />
      <main className={styles.main}>
        <p className={styles.note}>
          Imports, starting points, and players who aren’t on the app yet. Only the admin can make
          these changes.
        </p>
        {days.length === 0 ? (
          <EmptyState
            icon="clock"
            heading="Nothing yet"
            body="When the admin imports old results or changes starting points, it shows here."
          />
        ) : (
          days.map((day) => (
            <section key={day.label} className={styles.section} aria-label={day.label}>
              <h2 className={styles.overline}>{day.label}</h2>
              <ul className={styles.list}>
                {day.items.map((item) => (
                  <li key={item.id}>
                    <ActivityItem
                      sentence={item.sentence}
                      time={item.time}
                      dateTime={item.dateTime}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>
    </div>
  );
}
