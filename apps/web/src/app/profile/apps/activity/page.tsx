import { APP_ACTIVITY_DAYS, listAppActivity } from '@kickoff/db';
import { ActivityItem, EmptyState } from '@kickoff/ui';

import { database } from '../../../../lib/db.ts';
import { appActivityDays } from '../../../../lib/profile/connected-apps.ts';
import { connectedAppsHref } from '../../../../lib/routes/redirects.ts';
import styles from '../../profile.module.css';
import { ProfileShell } from '../../ProfileShell.tsx';
import { loadSubpage } from '../../subpage.ts';
import page from '../apps.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Activity' };

/**
 * Connected apps › Activity (#48): what each AI app read and when, and when it was connected or
 * disconnected, newest first, grouped by day in the person's time zone.
 */
export default async function AppActivityPage() {
  const { user, inLeague } = await loadSubpage();
  const now = new Date();
  const days = appActivityDays(
    await listAppActivity(database().db, user.id, now),
    user.timeZone,
    now,
  );

  return (
    <ProfileShell
      user={user}
      inLeague={inLeague}
      title="Activity"
      backHref={connectedAppsHref}
      backLabel="Back to Connected apps"
    >
      <div className={page.page}>
        {days.length === 0 ? (
          <EmptyState
            icon="clock"
            heading="Nothing yet"
            body="When an AI app you connected reads your leagues, picks or the table, it shows here."
          />
        ) : (
          days.map((day) => (
            <section key={day.label} className={styles.section} aria-label={day.label}>
              <h2 className={styles.sectionTitle}>{day.label}</h2>
              <ul className={[styles.card, page.list].join(' ')}>
                {day.items.map((item) => (
                  <li key={item.id}>
                    <ActivityItem
                      sentence={item.sentence}
                      icon={item.icon}
                      time={item.time}
                      dateTime={item.dateTime}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <p className={page.note}>Activity older than {APP_ACTIVITY_DAYS} days is deleted.</p>
      </div>
    </ProfileShell>
  );
}
