import { AppHeader, headerBandClassName } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';
import { MainHeader } from '../_pool/MainHeader.tsx';
import styles from './profile.module.css';
import { ProfileBackLink } from './ProfileBackLink.tsx';

import type { CurrentUser } from '../../lib/auth/session.ts';
import type { ReactNode } from 'react';

interface ProfileShellProps {
  readonly user: CurrentUser;
  /** The player is in a league, so the wide header shows the main tabs. */
  readonly inLeague: boolean;
  /** The page title: the back header's on phones, the page heading on desktop. */
  readonly title: string;
  readonly backHref: string;
  readonly backLabel: string;
  /** Extra content inside the phone header, under the back row (the identity card). */
  readonly headerExtra?: ReactNode;
  /**
   * The Profile page itself. Wide screens reach it from the avatar in the header, so it gets no
   * back link there; its sub-pages do, as under Manage. Its phone back link goes to the page the
   * player came from, with `backHref` as the fallback.
   */
  readonly topLevel?: boolean;
  readonly children: ReactNode;
}

/**
 * The frame of the profile pages. Phones get a back header (Penpot `Device=phone-back`); wide
 * screens keep the main header with the avatar ringed, as on the desktop board, and a back link
 * over the title on the sub-pages.
 */
export function ProfileShell({
  user,
  inLeague,
  title,
  backHref,
  backLabel,
  headerExtra,
  topLevel = false,
  children,
}: ProfileShellProps) {
  const avatar = { name: user.name, href: '/profile' };
  return (
    <div className={styles.screen}>
      <div className={[styles.phoneHeader, styles.phoneOnly, headerBandClassName()].join(' ')}>
        <AppHeader
          variant="back"
          bandBelow="always"
          title={title}
          backHref={backHref}
          backLabel={backLabel}
          linkAs={topLevel ? ProfileBackLink : AppLink}
        />
        {headerExtra}
      </div>
      <div className={styles.wideOnly}>
        {inLeague ? (
          <MainHeader user={{ name: user.name }} active="profile" />
        ) : (
          <AppHeader variant="home" user={avatar} homeHref="/leagues" linkAs={AppLink} />
        )}
      </div>
      <main className={styles.main}>
        {!topLevel && (
          <AppLink href={backHref} className={[styles.backLink, styles.wideOnly].join(' ')}>
            {backLabel}
          </AppLink>
        )}
        <h1 className={[styles.pageTitle, styles.wideOnly].join(' ')}>{title}</h1>
        {children}
      </main>
    </div>
  );
}
