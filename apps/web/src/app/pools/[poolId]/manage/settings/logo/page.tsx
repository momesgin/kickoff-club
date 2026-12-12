import { findPoolLogoVersion } from '@kickoff/db';
import Link from 'next/link';

import { database } from '../../../../../../lib/db.ts';
import { defaultLogoLabel, poolLogo } from '../../../../../../lib/pools/pool-logo.ts';
import styles from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { loadSettings } from '../admin.ts';
import { resetLogo, saveLogo } from './actions.ts';
import { PoolLogoSettings } from './PoolLogoSettings.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pool logo' };

/** Manage › Settings › Pool logo: the competition's trophy, or a picture the admin uploads. */
export default async function PoolLogoPage({
  params,
}: PageProps<'/pools/[poolId]/manage/settings/logo'>) {
  const { poolId } = await params;
  const { user, loaded, settings } = await loadSettings(poolId);
  const logoVersion = await findPoolLogoVersion(database().db, poolId);
  const logo = poolLogo({ poolId, competitionSlug: settings.competitionSlug, logoVersion });

  return (
    <ManageShell user={user} {...loaded} active="settings">
      <Link href={`/pools/${poolId}/manage/settings`} className={styles.textLink}>
        Back to Settings
      </Link>
      <PoolLogoSettings
        fallback={logo.fallback}
        defaultLabel={defaultLogoLabel(settings.competitionSlug, settings.competitionName)}
        {...(logo.src !== undefined && { src: logo.src })}
        save={saveLogo.bind(null, poolId)}
        reset={resetLogo.bind(null, poolId)}
      />
    </ManageShell>
  );
}
