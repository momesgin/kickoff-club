import { listPoolTeams } from '@kickoff/db';
import Link from 'next/link';

import { database } from '../../../../../../lib/db.ts';
import { importEnabled } from '../../../../../../lib/import/server.ts';
import { teamLogoUrl } from '../../../../../../lib/pools/team-logos.ts';
import styles from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { loadSettings } from '../admin.ts';
import { findTeamLogos, removeAllTeamLogos, removeTeamLogo, saveTeamLogos } from './actions.ts';
import { TeamLogos } from './TeamLogos.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Team logos' };

/** Manage › Settings › Team logos (#211): logos in place of the shirts, for this pool only. */
export default async function TeamLogosPage({
  params,
}: PageProps<'/pools/[poolId]/manage/settings/logos'>) {
  const { poolId } = await params;
  const { user, loaded } = await loadSettings(poolId);
  const teams = await listPoolTeams(database().db, poolId);

  return (
    <ManageShell user={user} {...loaded} active="settings">
      <Link href={`/pools/${poolId}/manage/settings`} className={styles.textLink}>
        Back to Settings
      </Link>
      {teams.length === 0 ? (
        <p className={styles.note}>
          The fixtures haven’t been published yet. Teams show here once they are.
        </p>
      ) : (
        <TeamLogos
          teams={teams.map((team) => ({
            id: team.id,
            name: team.name,
            shortName: team.shortName,
            code: team.code,
            colour: team.mainColour,
            ...(team.logoVersion !== null && {
              logo: teamLogoUrl(poolId, team.id, team.logoVersion),
            }),
          }))}
          save={saveTeamLogos.bind(null, poolId)}
          {...(importEnabled() && { find: findTeamLogos.bind(null, poolId) })}
          remove={removeTeamLogo.bind(null, poolId)}
          removeAll={removeAllTeamLogos.bind(null, poolId)}
        />
      )}
    </ManageShell>
  );
}
