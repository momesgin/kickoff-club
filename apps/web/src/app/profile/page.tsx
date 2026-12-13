import { findProfile, listPoolStandings, listSeasonRounds } from '@kickoff/db';
import { Avatar, Button, Divider, SettingsDisclosure, SettingsRow } from '@kickoff/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { timeZoneCity, timeZoneOptions } from '../../lib/onboarding/time-zones.ts';
import { supportedTimeZones } from '../../lib/onboarding/validate.ts';
import { poolHref, switcherOf } from '../../lib/pools/current.ts';
import { loadLastPool } from '../../lib/pools/server.ts';
import { signInMethod } from '../../lib/profile/preferences.ts';
import { summariseRounds } from '../../lib/results/view.ts';
import { seasonSoFar } from '../../lib/table/view.ts';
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

import type { PlayerPool } from '@kickoff/db';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Profile' };

/** Only one of Your details is open at a time. */
const GROUP = 'profile-details';

interface SeasonNumbers {
  readonly rank: string;
  readonly points: string;
  readonly correct: string;
  readonly bestRound: string;
}

function Identity({
  name,
  pool,
  season,
}: {
  name: string;
  /** The pool the player last opened. */
  pool: PlayerPool | undefined;
  season: SeasonNumbers | undefined;
}) {
  const line = pool
    ? `${pool.role === 'player' ? 'Playing in' : 'Running'} ${pool.poolName}`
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
      {season && (
        <dl className={styles.stats}>
          {(
            [
              ['Rank', season.rank],
              ['Points', season.points],
              ['Correct', season.correct],
              ['Best round', season.bestRound],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className={styles.stat}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** Your numbers this season in the pool you last opened, once a round has been scored. */
async function seasonNumbers(
  db: ReturnType<typeof database>['db'],
  pool: PlayerPool | undefined,
): Promise<SeasonNumbers | undefined> {
  if (!pool) return undefined;
  const [seasonRounds, standings] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    listPoolStandings(db, pool.poolId),
  ]);
  return seasonSoFar({
    standings,
    rounds: summariseRounds(seasonRounds, new Date()),
    matchesPlayed: new Map(
      seasonRounds.map((round) => [
        round.id,
        round.matches.filter((match) => match.status === 'finished').length,
      ]),
    ),
    you: pool.membershipId,
    roundLabel: pool.roundLabel,
  }).you;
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
  const [profile, cookieStore, current] = await Promise.all([
    findProfile(db, user.id),
    cookies(),
    loadLastPool(user.id),
  ]);
  // The session outlived the account (deleted in another browser): start again.
  if (!profile) redirect('/sign-in');

  const season = await seasonNumbers(db, current.pool);
  const identity = <Identity name={profile.name} pool={current.pool} season={season} />;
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
            <SettingsRow
              label="Email"
              hint={`${profile.email} · ${signInMethod(profile.signInProviders)}`}
            />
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
