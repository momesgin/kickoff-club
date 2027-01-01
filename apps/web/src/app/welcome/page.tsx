import { findProfile } from '@kickoff/db';
import { AppHeader } from '@kickoff/ui';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { timeZoneOptions } from '../../lib/onboarding/time-zones.ts';
import { supportedTimeZones } from '../../lib/onboarding/validate.ts';
import styles from './welcome.module.css';
import { WelcomeForm } from './WelcomeForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Welcome' };

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  if (user.onboarded) redirect('/');
  const profile = await findProfile(database().db, user.id);
  // The session outlived the account (deleted in another browser): start again.
  if (!profile) redirect('/sign-in');

  return (
    <div className={styles.screen}>
      <AppHeader />
      <main className={styles.main}>
        <WelcomeForm
          initialName={user.name}
          initialEmails={{
            receiptEmails: profile.receiptEmails,
            reminder: profile.reminder,
            reminderTime: profile.reminderTime,
            revealAlerts: profile.revealAlerts,
          }}
          timeZones={timeZoneOptions(supportedTimeZones(), new Date())}
        />
      </main>
    </div>
  );
}
