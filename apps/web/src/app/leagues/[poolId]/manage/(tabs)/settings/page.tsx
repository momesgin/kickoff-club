import { findPoolLogoVersion, listPoolTeams, listTeamLogoVersions } from '@kickoff/db';
import { FixedRules, SettingsDisclosure } from '@kickoff/ui';

import { database } from '../../../../../../lib/db.ts';
import { importEnabled } from '../../../../../../lib/import/server.ts';
import { isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { defaultLogoLabel, poolLogo } from '../../../../../../lib/pools/pool-logo.ts';
import {
  MAX_POOL_NAME,
  MAX_PRIZE_NOTE,
  settingsView,
} from '../../../../../../lib/pools/settings.ts';
import { ownLogoUrl, teamLogoUrl } from '../../../../../../lib/pools/team-logos.ts';
import styles from '../../manage.module.css';
import { savePoolName, savePrizeNote, saveVisibility } from './actions.ts';
import { loadSettings } from './admin.ts';
import { DetailForm } from './DetailForm.tsx';
import { resetLogo, saveLogo } from './logo/actions.ts';
import { PoolLogoSettings } from './logo/PoolLogoSettings.tsx';
import {
  findTeamLogos,
  removeAllOwnTeamLogos,
  removeAllTeamLogos,
  removeOwnTeamLogo,
  removeTeamLogo,
  saveOwnTeamLogos,
  saveTeamLogos,
} from './logos/actions.ts';
import { TeamLogos } from './logos/TeamLogos.tsx';
import { SettingsLink } from './SettingsLink.tsx';
import { VisibilityForm } from './VisibilityForm.tsx';

import type { PoolTeam } from '@kickoff/db';
import type { Metadata } from 'next';
import type { WhoCanJoin } from './actions.ts';

export const metadata: Metadata = { title: 'League settings' };

/** Rows in the same group close each other, so one setting is open at a time. */
const GROUP = 'pool-settings';

const joinHints: Record<WhoCanJoin, string> = {
  private: 'Anyone with your invite, at once',
  approval: 'With your invite, and you approve',
  public: 'Anyone can find it and join',
};

/**
 * Manage › Settings (Penpot `phone / manage-settings`): the pool's details and its rules. Each
 * setting you can change opens in place under its row, on phones and wide screens alike (#239),
 * so the list never goes away while you edit. Once the season is over the pool is read-only, so
 * its details and rules show as plain text, and only Delete is left (#412).
 */
export default async function SettingsPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/settings'>) {
  const { poolId } = await params;
  const { settings, kind } = await loadSettings(poolId);
  // A competition league (EPL) saves each image on the team itself, so it shows in every league
  // and stays for next season (#511). A private league keeps its own images (#211).
  const ownImages = kind === 'competition';
  const [teams, logoVersion, finished, ownVersions] = await Promise.all([
    listPoolTeams(database().db, poolId),
    findPoolLogoVersion(database().db, poolId),
    isPoolFinished(poolId),
    ownImages ? listTeamLogoVersions(database().db) : new Map<string, string>(),
  ]);
  const view = settingsView(settings);
  const rules = [
    { label: 'Competition', value: view.competition },
    ...view.rules.map((rule) => ({ label: rule.label, value: rule.hint })),
  ];
  const deleteSection = (
    <section className={styles.section} aria-labelledby="delete">
      <h2 id="delete" className={styles.overline}>
        Delete
      </h2>
      <div className={styles.list}>
        {/* It asks for the pool's name first, so it has its own page, like Delete my account. */}
        <SettingsLink
          label="Delete this league"
          hint="Removes it for every player, with all picks"
          value=""
          href={`/leagues/${poolId}/manage/delete`}
        />
      </div>
    </section>
  );

  if (finished) {
    return (
      <>
        <section className={styles.section} aria-labelledby="pool">
          <h2 id="pool" className={styles.overline}>
            League
          </h2>
          <FixedRules
            note="The season is over, so nothing here can change."
            rules={[
              { label: 'Name', value: settings.name },
              ...(settings.prizeNote ? [{ label: 'Prize note', value: settings.prizeNote }] : []),
              ...rules,
            ]}
          />
        </section>
        {deleteSection}
      </>
    );
  }
  const imageOf = (team: PoolTeam): string | undefined => {
    if (ownImages) {
      const version = ownVersions.get(team.id);
      return version === undefined ? undefined : ownLogoUrl(team.id, version);
    }
    return team.logoVersion === null ? undefined : teamLogoUrl(poolId, team.id, team.logoVersion);
  };
  const whoCanJoin: WhoCanJoin =
    settings.visibility === 'private' && settings.joinApproval ? 'approval' : settings.visibility;
  const withLogo = teams.filter((team) => imageOf(team) !== undefined).length;
  const logo = poolLogo({ poolId, competitionSlug: settings.competitionSlug, logoVersion });
  const trophyLabel = defaultLogoLabel(settings.competitionSlug, settings.competitionName);

  return (
    <>
      <section className={styles.section} aria-labelledby="pool">
        <h2 id="pool" className={styles.overline}>
          League
        </h2>
        <div className={styles.list}>
          <SettingsDisclosure
            id="name"
            group={GROUP}
            label="Name"
            hint="Shown to every player"
            value={settings.name}
          >
            <DetailForm
              action={savePoolName.bind(null, poolId)}
              label="League name"
              name="name"
              current={settings.name}
              maxLength={MAX_POOL_NAME}
              hint={`Up to ${String(MAX_POOL_NAME)} characters.`}
              required
            />
          </SettingsDisclosure>
          <SettingsDisclosure
            id="logo"
            group={GROUP}
            label="League image"
            hint={logoVersion === null ? trophyLabel : 'Your image'}
          >
            <PoolLogoSettings
              fallback={logo.fallback}
              defaultLabel={trophyLabel}
              {...(logo.src !== undefined && { src: logo.src })}
              save={saveLogo.bind(null, poolId)}
              reset={resetLogo.bind(null, poolId)}
            />
          </SettingsDisclosure>
          <SettingsDisclosure
            id="prize"
            group={GROUP}
            label="Prize note"
            hint={settings.prizeNote ?? 'None yet. No money goes through Kickoff Club.'}
          >
            <DetailForm
              action={savePrizeNote.bind(null, poolId)}
              label="Prize note"
              name="prizeNote"
              current={settings.prizeNote ?? ''}
              maxLength={MAX_PRIZE_NOTE}
              hint="For example “£20 each, winner takes the pot”. Leave it empty to remove it."
            />
          </SettingsDisclosure>
          {kind === 'private' && (
            <SettingsDisclosure
              id="who-can-join"
              group={GROUP}
              label="Who can join"
              hint={joinHints[whoCanJoin]}
              value={whoCanJoin === 'public' ? 'Public' : 'Private'}
            >
              <VisibilityForm action={saveVisibility.bind(null, poolId)} current={whoCanJoin} />
            </SettingsDisclosure>
          )}
          <SettingsDisclosure
            id="team-logos"
            group={GROUP}
            label="Team images"
            hint={
              withLogo === 0
                ? `Shirts for now. Add images for ${ownImages ? 'every league' : 'this league'}.`
                : `${String(withLogo)} of ${String(teams.length)} teams have an image`
            }
          >
            {teams.length === 0 ? (
              <p className={styles.note}>
                The fixtures haven’t been published yet. Teams show here once they are.
              </p>
            ) : (
              <TeamLogos
                teams={teams.map((team) => {
                  const image = imageOf(team);
                  return {
                    id: team.id,
                    name: team.name,
                    shortName: team.shortName,
                    code: team.code,
                    colour: team.mainColour,
                    ...(image !== undefined && { logo: image }),
                  };
                })}
                everyLeague={ownImages}
                save={(ownImages ? saveOwnTeamLogos : saveTeamLogos).bind(null, poolId)}
                {...(importEnabled() && { find: findTeamLogos.bind(null, poolId) })}
                remove={(ownImages ? removeOwnTeamLogo : removeTeamLogo).bind(null, poolId)}
                removeAll={(ownImages ? removeAllOwnTeamLogos : removeAllTeamLogos).bind(
                  null,
                  poolId,
                )}
              />
            )}
          </SettingsDisclosure>
        </div>
      </section>

      {importEnabled() && (
        <section className={styles.section} aria-labelledby="history">
          <h2 id="history" className={styles.overline}>
            History
          </h2>
          <div className={styles.list}>
            {/* Import has several steps of its own, so it keeps its own page. */}
            <SettingsLink
              label="Import old results"
              hint={
                settings.rulesLocked && settings.pickStyle === 'home_away'
                  ? 'Update everyone’s points from your latest table'
                  : 'Starting points from your old table or picks'
              }
              value=""
              href={`/leagues/${poolId}/manage/import`}
            />
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="rules">
        <h2 id="rules" className={styles.overline}>
          Rules
        </h2>
        <FixedRules
          note={view.lockNote ?? 'Rules lock when the first match kicks off.'}
          rules={rules}
        />
      </section>

      {deleteSection}
    </>
  );
}
