import { AppHeader, BottomNav, Notice } from '@kickoff/ui';

import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { switcherOf } from '../../../../lib/pools/current.ts';
import { PageTitle } from '../../../_pool/PageTitle.tsx';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import { AssistantButton } from './assistant/AssistantButton.tsx';
import styles from './manage.module.css';
import { ManageTabs } from './ManageTabs.tsx';

import type { CurrentUser } from '../../../../lib/auth/session.ts';
import type { PlayerPools } from '../../../../lib/pools/server.ts';
import type { ReactNode } from 'react';

/** Where a page one level under a tab goes back to, e.g. Settings › Pool name back to Settings. */
export interface ManageBack {
  /** The page title in the phone's back header. */
  readonly title: string;
  readonly href: string;
  /** The page it goes back to, e.g. "Settings": read as "Back to Settings". */
  readonly to: string;
}

/**
 * The Manage tab's frame (Penpot `phone / manage-*`): the pool header, the sub-tabs and the bottom
 * nav. Settings is the admin's alone.
 *
 * A page one level under a tab passes `back`. Then phones get a back header and no bottom nav,
 * like every other sub-page in the app (Profile, Invite, Create a pool). Wide screens keep the pool
 * header, where the tabs live, with a back link and the title on the page.
 *
 * Once the season is over (`finished`), a notice says the pool is read-only (#412).
 */
export function ManageShell({
  user,
  pools,
  pool,
  back,
  assistant = false,
  finished = false,
  children,
}: PlayerPools & {
  readonly user: CurrentUser;
  readonly back?: ManageBack;
  /** Offer the pool assistant (#370), when it is switched on. */
  readonly assistant?: boolean;
  /** The pool's season is over, so nothing in it can change. */
  readonly finished?: boolean;
  readonly children: ReactNode;
}) {
  const notice = finished && (
    <Notice kind="info">
      This pool’s season is over, so it’s read-only now.
      {pool.role === 'admin' && ' You can still delete it in Settings.'}
    </Notice>
  );
  const header = (bandBelow?: 'phone') => (
    <PoolHeader
      user={{ name: user.name }}
      {...switcherOf(pools, pool)}
      active="manage"
      bandBelow={bandBelow}
    />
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
        <div className={styles.wideOnly}>{header()}</div>
        <main className={styles.main}>
          <AppLink href={back.href} className={[styles.textLink, styles.wideOnly].join(' ')}>
            {label}
          </AppLink>
          <h1 className={[styles.pageTitle, styles.wideOnly].join(' ')}>{back.title}</h1>
          {notice}
          {children}
        </main>
      </div>
    );
  }
  return (
    <div className={styles.screen}>
      {header('phone')}
      <PageTitle title="Manage" />
      <div className={styles.subTabs}>
        <ManageTabs poolId={pool.poolId} admin={pool.role === 'admin'} />
      </div>
      <main className={[styles.main, assistant && styles.withAssistant].filter(Boolean).join(' ')}>
        {notice}
        {children}
      </main>
      <div className={styles.bottomBar}>
        {assistant && <AssistantButton poolId={pool.poolId} poolName={pool.poolName} />}
        <BottomNav items={playerTabs(pool.poolId, true)} active="manage" linkAs={AppLink} />
      </div>
    </div>
  );
}
