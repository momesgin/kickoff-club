import { AppHeader, BottomNav, SubTabs } from '@kickoff/ui';

import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { switcherOf } from '../../../../lib/pools/current.ts';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import styles from './manage.module.css';

import type { CurrentUser } from '../../../../lib/auth/session.ts';
import type { PlayerPools } from '../../../../lib/pools/server.ts';
import type { ReactNode } from 'react';

export type ManageTab = 'matchweek' | 'members' | 'settings';

/** Where a page one level under a tab goes back to, e.g. Settings › Pool name back to Settings. */
export interface ManageBack {
  /** The page title in the phone's back header. */
  readonly title: string;
  readonly href: string;
  /** The page it goes back to, e.g. "Settings": read as "Back to Settings". */
  readonly to: string;
}

/**
 * The Manage tab's frame (Penpot `phone / manage-*`): the pool header, "Manage pool" with the
 * viewer's role, the sub-tabs and the bottom nav. Settings is the admin's alone.
 *
 * A page one level under a tab passes `back`. Then phones get a back header and no bottom nav,
 * like every other sub-page in the app (Profile, Invite, Create a pool). Wide screens keep the pool
 * header, where the tabs live, with a back link and the title on the page.
 */
export function ManageShell({
  user,
  pools,
  pool,
  active,
  back,
  children,
}: PlayerPools & {
  readonly user: CurrentUser;
  readonly active: ManageTab;
  readonly back?: ManageBack;
  readonly children: ReactNode;
}) {
  const base = `/pools/${pool.poolId}/manage`;
  const header = (
    <PoolHeader user={{ name: user.name }} {...switcherOf(pools, pool)} active="manage" />
  );
  if (back) {
    const label = `Back to ${back.to}`;
    return (
      <div className={styles.screen}>
        <div className={styles.phoneOnly}>
          <AppHeader
            variant="back"
            title={back.title}
            backHref={back.href}
            backLabel={label}
            linkAs={AppLink}
          />
        </div>
        <div className={styles.wideOnly}>{header}</div>
        <main className={styles.main}>
          <AppLink href={back.href} className={[styles.textLink, styles.wideOnly].join(' ')}>
            {label}
          </AppLink>
          <h1 className={[styles.pageTitle, styles.wideOnly].join(' ')}>{back.title}</h1>
          {children}
        </main>
      </div>
    );
  }
  return (
    <div className={styles.screen}>
      {header}
      <div className={styles.band}>
        <div className={styles.bandInner}>
          <h1 className={styles.title}>Manage pool</h1>
          <p className={styles.lede}>
            {pool.role === 'admin' ? 'You’re the admin' : 'You’re a co-admin'}
          </p>
        </div>
      </div>
      <SubTabs
        className={styles.subTabs}
        label="Manage"
        items={[
          { id: 'matchweek', label: 'Matchweek', href: `${base}/matchweek` },
          { id: 'members', label: 'Members', href: `${base}/members` },
          ...(pool.role === 'admin'
            ? [{ id: 'settings', label: 'Settings', href: `${base}/settings` }]
            : []),
        ]}
        active={active}
        linkAs={AppLink}
      />
      <main className={styles.main}>{children}</main>
      <BottomNav
        className={styles.bottomNav}
        items={playerTabs(pool.poolId, true)}
        active="manage"
        linkAs={AppLink}
      />
    </div>
  );
}
