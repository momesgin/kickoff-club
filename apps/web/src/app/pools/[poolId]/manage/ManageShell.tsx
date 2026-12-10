import { BottomNav, SubTabs } from '@kickoff/ui';

import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { switcherOf } from '../../../../lib/pools/current.ts';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import styles from './manage.module.css';

import type { CurrentUser } from '../../../../lib/auth/session.ts';
import type { PlayerPools } from '../../../../lib/pools/server.ts';
import type { ReactNode } from 'react';

export type ManageTab = 'matchweek' | 'members' | 'settings';

/**
 * The Manage tab's frame (Penpot `phone / manage-*`): the pool header, "Manage pool" with the
 * viewer's role, the sub-tabs and the bottom nav. Settings is the admin's alone.
 */
export function ManageShell({
  user,
  pools,
  pool,
  active,
  children,
}: PlayerPools & {
  readonly user: CurrentUser;
  readonly active: ManageTab;
  readonly children: ReactNode;
}) {
  const base = `/pools/${pool.poolId}/manage`;
  return (
    <div className={styles.screen}>
      <PoolHeader user={{ name: user.name }} {...switcherOf(pools, pool)} active="manage" />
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
