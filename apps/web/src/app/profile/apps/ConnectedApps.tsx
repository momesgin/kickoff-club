import { ActionRow, Divider } from '@kickoff/ui';
import { Fragment } from 'react';

import { appActivityValue, connectedAppLine } from '../../../lib/profile/connected-apps.ts';
import { CopyButton } from '../../_shared/CopyButton.tsx';
import { SettingsLink } from '../SettingsLink.tsx';
import styles from './apps.module.css';
import { DisconnectButton } from './DisconnectButton.tsx';

import type { AppActivityCounts, ConnectedApp } from '@kickoff/db';

interface ConnectedAppsProps {
  readonly apps: readonly ConnectedApp[];
  readonly activity: AppActivityCounts;
  /** The MCP server's address, to paste in an AI app. */
  readonly address: string;
  readonly timeZone: string;
  readonly now: Date;
}

/**
 * Inside the Connected apps row on Profile: the AI apps that can read this person's Kickoff Club
 * (#48), and how to connect one.
 */
export function ConnectedApps({ apps, activity, address, timeZone, now }: ConnectedAppsProps) {
  return (
    <div className={styles.panel}>
      {(apps.length > 0 || activity.total > 0) && (
        <div className={styles.rows}>
          {apps.map((app) => (
            <Fragment key={app.clientId}>
              <ActionRow
                name={app.name}
                detail={connectedAppLine(app, now, timeZone)}
                actions={<DisconnectButton clientId={app.clientId} name={app.name} />}
              />
              <Divider />
            </Fragment>
          ))}
          <SettingsLink
            label="Activity"
            hint="What connected apps read, and when"
            value={appActivityValue(activity)}
            href="/profile/apps/activity"
          />
        </div>
      )}
      {apps.length > 0 && (
        <p className={styles.note}>
          To use an app again after you disconnect it, connect it from the app again.
        </p>
      )}

      <section className={styles.connect} aria-labelledby="connect-app">
        <h3 id="connect-app" className={styles.heading}>
          Connect an AI app
        </h3>
        <p className={styles.text}>
          Claude and other AI apps that support MCP can read your leagues, picks and the table. They
          can&apos;t make picks or change anything.
        </p>
        <p className={styles.address}>{address}</p>
        <CopyButton text={address} label="Copy address" />
        <ol className={styles.steps}>
          <li>In the AI app, add a custom connector.</li>
          <li>Paste this address and save.</li>
          <li>Sign in to Kickoff Club and press Allow.</li>
        </ol>
      </section>
    </div>
  );
}
