import { listAppActivity, listConnectedApps } from '@kickoff/db';
import { ActionRow, Divider } from '@kickoff/ui';
import { Fragment } from 'react';

import { env } from '../../../env.ts';
import { mcpResource } from '../../../lib/auth/adapters/better-auth.ts';
import { database } from '../../../lib/db.ts';
import { appActivityValue, connectedAppLine } from '../../../lib/profile/connected-apps.ts';
import { CopyButton } from '../../_shared/CopyButton.tsx';
import styles from '../profile.module.css';
import { ProfileShell } from '../ProfileShell.tsx';
import { SettingsLink } from '../SettingsLink.tsx';
import { loadSubpage } from '../subpage.ts';
import page from './apps.module.css';
import { DisconnectButton } from './DisconnectButton.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Connected apps' };

/** The AI apps that can read this person's Kickoff Club (#48), and how to connect one. */
export default async function ConnectedAppsPage() {
  const { user, inLeague } = await loadSubpage();
  const { db } = database();
  const now = new Date();
  const [apps, activity] = await Promise.all([
    listConnectedApps(db, user.id),
    listAppActivity(db, user.id, now),
  ]);
  const address = mcpResource(env().appUrl);

  return (
    <ProfileShell
      user={user}
      inLeague={inLeague}
      title="Connected apps"
      backHref="/profile"
      backLabel="Back to Profile"
    >
      <div className={page.page}>
        {apps.length > 0 && (
          <>
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Connected</h2>
              <div className={styles.card}>
                {apps.map((app, index) => (
                  <Fragment key={app.clientId}>
                    {index > 0 && <Divider />}
                    <ActionRow
                      name={app.name}
                      detail={connectedAppLine(app, now, user.timeZone)}
                      actions={<DisconnectButton clientId={app.clientId} name={app.name} />}
                    />
                  </Fragment>
                ))}
              </div>
            </section>
            <p className={page.note}>
              To use an app again after you disconnect it, connect it from the app again.
            </p>
          </>
        )}

        {(apps.length > 0 || activity.length > 0) && (
          <div className={styles.card}>
            <SettingsLink
              label="Activity"
              hint="What connected apps read, and when"
              value={appActivityValue(activity, now)}
              href="/profile/apps/activity"
            />
          </div>
        )}

        <section className={page.connect} aria-labelledby="connect-app">
          <h2 id="connect-app" className={page.heading}>
            Connect an AI app
          </h2>
          <p className={page.text}>
            Claude and other AI apps that support MCP can read your leagues, picks and the table.
            They can&apos;t make picks or change anything.
          </p>
          <p className={page.address}>{address}</p>
          <CopyButton text={address} label="Copy address" />
          <ol className={page.steps}>
            <li>In the AI app, add a custom connector.</li>
            <li>Paste this address and save.</li>
            <li>Sign in to Kickoff Club and press Allow.</li>
          </ol>
        </section>
      </div>
    </ProfileShell>
  );
}
