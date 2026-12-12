import { listPoolActivity } from '@kickoff/db';
import { EmptyState, Icon, Notice } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { activityDays } from '../../../../../lib/pools/activity.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import styles from '../manage.module.css';
import { ManageShell } from '../ManageShell.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Activity' };

/**
 * Manage › Activity (Penpot `phone / manage-activity`, #44): every admin action in the pool,
 * newest first, grouped by day in the viewer's time zone.
 */
export default async function ActivityPage({
  params,
}: PageProps<'/pools/[poolId]/manage/activity'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const loaded = await loadPool(user.id, poolId);
  const { pool } = loaded;
  if (pool.role === 'player') notFound();

  const entries = await listPoolActivity(database().db, pool.poolId);
  const days = activityDays(entries, pool.roundLabel, user.timeZone, new Date());

  return (
    <ManageShell user={user} {...loaded} active="activity">
      <Notice>Every admin action in this pool shows here, with who did it and when.</Notice>
      {days.length === 0 ? (
        <EmptyState
          icon="clock"
          heading="Nothing yet"
          body="When an admin approves a player, sends a reminder or changes a setting, it shows here."
        />
      ) : (
        days.map((day) => (
          <section key={day.label} className={styles.section} aria-label={day.label}>
            <h2 className={styles.overline}>{day.label}</h2>
            <ul className={styles.list}>
              {day.items.map((item) => (
                <li key={item.id} className={styles.activityItem}>
                  <span className={styles.activityIcon} aria-hidden="true">
                    <Icon name="clock" />
                  </span>
                  <span className={styles.activityText}>
                    <span>{item.sentence}</span>
                    <span className={styles.activityTime}>{item.time}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </ManageShell>
  );
}
