import { findPoolLogoVersion, listPoolTeams } from '@kickoff/db';
import { Notice, SettingsRow } from '@kickoff/ui';

import { database } from '../../../../../lib/db.ts';
import { importEnabled } from '../../../../../lib/import/server.ts';
import { defaultLogoLabel } from '../../../../../lib/pools/pool-logo.ts';
import { settingsView } from '../../../../../lib/pools/settings.ts';
import styles from '../manage.module.css';
import { ManageShell } from '../ManageShell.tsx';
import { loadSettings } from './admin.ts';
import { SettingsLink } from './SettingsLink.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pool settings' };

/** Manage › Settings (Penpot `phone / manage-settings`): the pool's details and its rules. */
export default async function SettingsPage({
  params,
}: PageProps<'/pools/[poolId]/manage/settings'>) {
  const { poolId } = await params;
  const { user, loaded, settings } = await loadSettings(poolId);
  const [teams, logoVersion] = await Promise.all([
    listPoolTeams(database().db, poolId),
    findPoolLogoVersion(database().db, poolId),
  ]);
  const view = settingsView(settings);
  const withLogo = teams.filter((team) => team.logoVersion !== null).length;
  const base = `/pools/${poolId}/manage/settings`;

  return (
    <ManageShell user={user} {...loaded} active="settings">
      <section className={styles.section} aria-labelledby="pool">
        <h2 id="pool" className={styles.overline}>
          Pool
        </h2>
        <div className={styles.list}>
          <SettingsLink
            label="Name"
            hint="Shown to every player"
            value={settings.name}
            href={`${base}/name`}
          />
          <SettingsLink
            label="Pool logo"
            hint={
              logoVersion === null
                ? defaultLogoLabel(settings.competitionSlug, settings.competitionName)
                : 'Your picture'
            }
            value=""
            href={`${base}/logo`}
          />
          <SettingsLink
            label="Prize note"
            hint={settings.prizeNote ?? 'None yet. No money goes through Kickoff Club.'}
            value=""
            href={`${base}/prize`}
          />
          <SettingsRow label="Competition" hint={view.competition} />
          <SettingsLink
            label="Team logos"
            hint={
              withLogo === 0
                ? 'Shirts for now. Add logos for this pool.'
                : `${String(withLogo)} of ${String(teams.length)} teams have a logo`
            }
            value=""
            href={`${base}/logos`}
          />
        </div>
      </section>

      {importEnabled() && (
        <section className={styles.section} aria-labelledby="history">
          <h2 id="history" className={styles.overline}>
            History
          </h2>
          <div className={styles.list}>
            <SettingsLink
              label="Import old results"
              hint="From screenshots of your old sheet"
              value=""
              href={`/pools/${poolId}/manage/import`}
            />
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="rules">
        <h2 id="rules" className={styles.overline}>
          Rules
        </h2>
        <div className={styles.list}>
          {view.rules.map((rule) => (
            <SettingsRow key={rule.label} label={rule.label} hint={rule.hint} />
          ))}
        </div>
        {view.lockNote && (
          <Notice kind="info" icon="lock">
            {view.lockNote}
          </Notice>
        )}
      </section>
    </ManageShell>
  );
}
