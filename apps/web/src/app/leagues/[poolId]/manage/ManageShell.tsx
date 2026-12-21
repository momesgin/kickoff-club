import { AppHeader, BottomNav, Notice } from '@kickoff/ui';

import { AppLink, mainTabs } from '../../../../lib/nav.tsx';
import { leagueOf } from '../../../../lib/pools/current.ts';
import { LeagueBand } from '../../../_pool/LeagueBand.tsx';
import { MainHeader } from '../../../_pool/MainHeader.tsx';
import { AssistantButton } from './assistant/AssistantButton.tsx';
import styles from './manage.module.css';
import { ManageMenu, ManageTabs } from './ManageTabs.tsx';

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
 * The Manage tab's frame (Penpot `phone / manage-*`): the header, the league's band and tabs, Manage's
 * own tabs and the bottom nav. Settings is the admin's alone.
 *
 * A page one level under a tab passes `back`. Then phones get a back header and no bottom nav,
 * like every other sub-page in the app (Profile, Invite, Create a pool). Wide screens keep the main
 * header, where the tabs live, with a back link and the title on the page.
 *
 * Once the season is over (`finished`), a notice says the pool is read-only (#412).
 */
export function ManageShell({
  user,
  pool,
  back,
  assistant = false,
  finished = false,
  children,
}: Pick<PlayerPools, 'pool'> & {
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
      This league’s season is over, so it’s read-only now.
      {pool.role === 'admin' && ' You can still delete it in Settings.'}
    </Notice>
  );
  const header = (bandBelow?: 'phone') => (
    <MainHeader user={{ name: user.name }} active="leagues" bandBelow={bandBelow} />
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
      <LeagueBand league={leagueOf(pool)} active="manage" width="manage" />
      {/* Tabs on top on phones; a menu on the left on wide screens (#557). */}
      <div className={styles.body}>
        <div className={styles.subTabs}>
          <ManageTabs poolId={pool.poolId} admin={pool.role === 'admin'} />
        </div>
        <div className={styles.menu}>
          <ManageMenu poolId={pool.poolId} admin={pool.role === 'admin'} />
        </div>
        <main
          className={[styles.main, assistant && styles.withAssistant].filter(Boolean).join(' ')}
        >
          {notice}
          {children}
        </main>
      </div>
      <div className={styles.bottomBar}>
        {assistant && <AssistantButton poolId={pool.poolId} poolName={pool.poolName} />}
        <BottomNav items={mainTabs} active="leagues" linkAs={AppLink} />
      </div>
    </div>
  );
}
