import { countAppActivity, findProfile, listConnectedApps, listPlayerPools } from '@kickoff/db';
import { Avatar, Button, Divider, SettingsDisclosure } from '@kickoff/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { env } from '../../env.ts';
import { mcpResource } from '../../lib/auth/adapters/better-auth.ts';
import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { timeZoneCity, timeZoneOptions } from '../../lib/onboarding/time-zones.ts';
import { supportedTimeZones } from '../../lib/onboarding/validate.ts';
import { picksHref } from '../../lib/pools/current.ts';
import { connectedAppsValue } from '../../lib/profile/connected-apps.ts';
import { parseTheme, themeCookie } from '../../lib/theme/theme.ts';
import { appVersion } from '../../lib/version/server.ts';
import { formatVersion } from '../../lib/version/version.ts';
import { FOOTBALL_DATA_CREDIT } from '../_legal/details.ts';
import { legalOwner } from '../_legal/owner.ts';
import { signOut } from '../actions.ts';
import { AboutRows } from './AboutRows.tsx';
import { ConnectedApps } from './apps/ConnectedApps.tsx';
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

export default async function ProfilePage({ searchParams }: PageProps<'/profile'>) {
  const user = await requireUser();
  const { db } = database();
  const now = new Date();
  const [{ open }, profile, cookieStore, pools, apps, activity] = await Promise.all([
    searchParams,
    findProfile(db, user.id),
    cookies(),
    listPlayerPools(db, user.id),
    listConnectedApps(db, user.id),
    countAppActivity(db, user.id, now),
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
  const version = (
    <p className={styles.version}>
      Kickoff Club {formatVersion(appVersion())}
      <br />
      {FOOTBALL_DATA_CREDIT}
    </p>
  );

  return (
    <ProfileShell
      user={user}
      inLeague={pools.length > 0}
      title="Profile"
      backHref={pools.length > 0 ? picksHref : '/leagues'}
      backLabel="Back"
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
            <SettingsDisclosure
              id="connected-apps"
              label="Connected apps"
              hint="AI apps that can read your Kickoff Club"
              value={connectedAppsValue(apps)}
              defaultOpen={open === 'connected-apps'}
            >
              <ConnectedApps
                apps={apps}
                activity={activity}
                address={mcpResource(env().appUrl)}
                timeZone={user.timeZone}
                now={now}
              />
            </SettingsDisclosure>
            <Divider />
            <SettingsLink
              label="Delete my account"
              hint="Removes your account, your picks and your place in every league"
              value=""
              href="/profile/delete"
            />
          </Section>

          {legalOwner() && (
            <Section title="About">
              <AboutRows />
            </Section>
          )}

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
