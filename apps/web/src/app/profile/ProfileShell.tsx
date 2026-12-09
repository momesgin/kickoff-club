import { AppHeader } from '@kickoff/ui';

import { AppLink, playerTabs } from '../../lib/nav.tsx';
import styles from './profile.module.css';

import type { CurrentUser } from '../../lib/auth/session.ts';
import type { ReactNode } from 'react';

interface ProfileShellProps {
  readonly user: CurrentUser;
  /** The first pool's name for the desktop header, or null for a player with no pool yet. */
  readonly poolName: string | null;
  /** The page title: the back header's on phones, the page heading on desktop. */
  readonly title: string;
  readonly backHref: string;
  readonly backLabel: string;
  /** Extra content inside the phone header, under the back row (the identity card). */
  readonly headerExtra?: ReactNode;
  readonly children: ReactNode;
}

/**
 * The frame of the profile pages. Phones get a back header (Penpot `Device=phone-back`); wide
 * screens keep the pool header with the avatar ringed, as on the desktop board.
 */
export function ProfileShell({
  user,
  poolName,
  title,
  backHref,
  backLabel,
  headerExtra,
  children,
}: ProfileShellProps) {
  const avatar = { name: user.name, href: '/profile' };
  return (
    <div className={styles.screen}>
      <div className={[styles.phoneHeader, styles.phoneOnly].join(' ')}>
        <AppHeader
          variant="back"
          title={title}
          backHref={backHref}
          backLabel={backLabel}
          linkAs={AppLink}
        />
        {headerExtra}
      </div>
      <div className={styles.wideOnly}>
        {poolName === null ? (
          <AppHeader variant="home" user={avatar} linkAs={AppLink} />
        ) : (
          <AppHeader
            poolName={poolName}
            user={avatar}
            tabs={playerTabs}
            active="profile"
            linkAs={AppLink}
          />
        )}
      </div>
      <main className={styles.main}>
        <h1 className={[styles.pageTitle, styles.wideOnly].join(' ')}>{title}</h1>
        {children}
      </main>
    </div>
  );
}
