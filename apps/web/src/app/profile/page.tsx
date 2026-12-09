import { findProfile, listPoolSummaries } from '@kickoff/db';
import { Avatar, Button, Divider, SettingsRow } from '@kickoff/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { timeZoneCity } from '../../lib/onboarding/time-zones.ts';
import { poolLine, rulesSentence, signInMethod } from '../../lib/profile/preferences.ts';
import { parseTheme, themeCookie } from '../../lib/theme/theme.ts';
import { signOut } from '../actions.ts';
import styles from './profile.module.css';
import { ProfileSettings } from './ProfileSettings.tsx';
import { ProfileShell } from './ProfileShell.tsx';
import { SettingsLink } from './SettingsLink.tsx';

import type { PoolSummary } from '@kickoff/db';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Profile' };

function Identity({ name, pools }: { name: string; pools: readonly PoolSummary[] }) {
  const [first] = pools;
  const line = first
    ? `${first.role === 'player' ? 'Playing in' : 'Running'} ${first.poolName}`
    : 'Not in a pool yet';
  return (
    <section className={styles.identity} aria-label="You">
      <Avatar name={name} size="lg" you />
      <div className={styles.who}>
        <p className={styles.name} dir="auto">
          {name}
        </p>
        <p className={styles.whoLine} dir="auto">
          {line}
        </p>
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
  const [profile, pools, cookieStore] = await Promise.all([
    findProfile(db, user.id),
    listPoolSummaries(db, user.id),
    cookies(),
  ]);
  // The session outlived the account (deleted in another browser): start again.
  if (!profile) redirect('/sign-in');

  const identity = <Identity name={profile.name} pools={pools} />;
  const signOutForm = (
    <form action={signOut} className={styles.signOut}>
      <Button type="submit" kind="outline" fullWidth>
        Sign out
      </Button>
    </form>
  );

  return (
    <ProfileShell
      user={user}
      poolName={pools[0]?.poolName ?? null}
      title="Profile"
      backHref="/picks"
      backLabel="Back to My picks"
      headerExtra={identity}
    >
      <div className={styles.columns}>
        <div className={styles.settings}>
          <ProfileSettings
            theme={parseTheme(cookieStore.get(themeCookie)?.value)}
            emails={{
              receiptEmails: profile.receiptEmails,
              reminder: profile.reminder,
              revealAlerts: profile.revealAlerts,
              weeklyRecap: profile.weeklyRecap,
            }}
          />

          <Section title="Your details">
            <SettingsLink
              label="Display name"
              hint="Shown on the table and in group messages"
              value={profile.name}
              href="/profile/name"
            />
            <Divider />
            <SettingsRow
              label="Email"
              hint={`${profile.email} · ${signInMethod(profile.signInProviders)}`}
            />
            <Divider />
            <SettingsLink
              label="Time zone"
              hint="Kickoff times and deadlines use this"
              value={timeZoneCity(profile.timeZone)}
              href="/profile/time-zone"
            />
          </Section>

          {pools.map((pool) => (
            <Section key={pool.poolId} title={pools.length > 1 ? pool.poolName : 'League'}>
              <SettingsRow label={pool.poolName} hint={poolLine(pool)} />
              <Divider />
              <SettingsRow label="Rules" hint={rulesSentence(pool)} />
            </Section>
          ))}

          <Section title="Your account">
            <SettingsLink
              label="Delete my account"
              hint="Removes your account, your picks and your place in every pool"
              value=""
              href="/profile/delete"
            />
          </Section>

          <div className={styles.phoneOnly}>{signOutForm}</div>
        </div>

        <aside className={[styles.side, styles.wideOnly].join(' ')}>
          {identity}
          {signOutForm}
        </aside>
      </div>
    </ProfileShell>
  );
}
