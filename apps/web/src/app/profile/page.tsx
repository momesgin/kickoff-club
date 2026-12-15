import { findProfile, listConnectedApps } from '@kickoff/db';
import { Avatar, Button, Divider, SettingsDisclosure } from '@kickoff/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { timeZoneCity, timeZoneOptions } from '../../lib/onboarding/time-zones.ts';
import { supportedTimeZones } from '../../lib/onboarding/validate.ts';
import { poolHref, switcherOf } from '../../lib/pools/current.ts';
import { loadLastPool } from '../../lib/pools/server.ts';
import { connectedAppsValue } from '../../lib/profile/connected-apps.ts';
import { parseTheme, themeCookie } from '../../lib/theme/theme.ts';
import { appVersion } from '../../lib/version/server.ts';
import { formatVersion } from '../../lib/version/version.ts';
import { signOut } from '../actions.ts';
import { NameForm } from './NameForm.tsx';
import styles from './profile.module.css';
import { ProfileSettings } from './ProfileSettings.tsx';
import { ProfileShell } from './ProfileShell.tsx';
import { SettingsLink } from './SettingsLink.tsx';
import { TimeZoneForm } from './TimeZoneForm.tsx';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Profile' };

/** Only one of Your details is open at a time. */
const GROUP = 'profile-details';

function Identity({ name, email }: { name: string; email: string }) {
  return (
    <section className={styles.identity} aria-label="You">
      <Avatar name={name} size="lg" you />
      <div className={styles.who}>
        <p className={styles.name} dir="auto">
          {name}
        </p>
        <p className={styles.whoLine}>{email}</p>
      </div>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <div className={styles.card}>{children}</div>
    </section>
  );
}

export default async function ProfilePage() {
  const user = await requireUser();
  const { db } = database();
  const [profile, cookieStore, current, apps] = await Promise.all([
    findProfile(db, user.id),
    cookies(),
    loadLastPool(user.id),
    listConnectedApps(db, user.id),
  ]);
  // The session outlived the account (deleted in another browser): start again.
  if (!profile) redirect('/sign-in');

  const identity = <Identity name={profile.name} email={profile.email} />;
  const signOutForm = (
    <form action={signOut} className={styles.signOut}>
      <Button type="submit" kind="outline" fullWidth iconStart="sign-out">
        Sign out
      </Button>
    </form>
  );
  // Out of the way on purpose: the last thing on the page, small and muted.
  const version = <p className={styles.version}>Kickoff Club {formatVersion(appVersion())}</p>;

  return (
    <ProfileShell
      user={user}
      switcher={current.pool ? switcherOf(current.pools, current.pool) : null}
      title="Profile"
      backHref={current.pool ? poolHref(current.pool.poolId) : '/pools'}
      backLabel={current.pool ? 'Back to My picks' : 'Back to Your pools'}
      headerExtra={identity}
      topLevel
    >
      <div className={styles.columns}>
        <div className={styles.settings}>
          <ProfileSettings
            theme={parseTheme(cookieStore.get(themeCookie)?.value)}
            emails={{
              receiptEmails: profile.receiptEmails,
              reminder: profile.reminder,
              reminderTime: profile.reminderTime,
              revealAlerts: profile.revealAlerts,
              weeklyRecap: profile.weeklyRecap,
            }}
          />

          <Section title="Your details">
            <SettingsDisclosure
              id="name"
              group={GROUP}
              label="Display name"
              hint="Shown on the table and in group messages"
              value={profile.name}
            >
              <NameForm current={profile.name} />
            </SettingsDisclosure>
            <Divider />
            <SettingsDisclosure
              id="time-zone"
              group={GROUP}
              label="Time zone"
              hint="Kickoff times and deadlines use this"
              value={timeZoneCity(profile.timeZone)}
            >
              <TimeZoneForm
                current={profile.timeZone}
                timeZones={timeZoneOptions(supportedTimeZones(), new Date())}
              />
            </SettingsDisclosure>
          </Section>

          <Section title="Your account">
            <SettingsLink
              label="Connected apps"
              hint="AI apps that can read your Kickoff Club"
              value={connectedAppsValue(apps)}
              href="/profile/apps"
            />
            <Divider />
            <SettingsLink
              label="Delete my account"
              hint="Removes your account, your picks and your place in every pool"
              value=""
              href="/profile/delete"
            />
          </Section>

          <div className={styles.phoneOnly}>
            {signOutForm}
            {version}
          </div>
        </div>

        <aside className={[styles.side, styles.wideOnly].join(' ')}>
          {identity}
          {signOutForm}
          {version}
        </aside>
      </div>
    </ProfileShell>
  );
}
