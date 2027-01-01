import { AppHeader, BottomNav, Icon, Notice } from '@kickoff/ui';

import { AppLink, mainTabs } from '../../../../lib/nav.tsx';
import { leagueOf, poolHref } from '../../../../lib/pools/current.ts';
import { LeagueBand } from '../../../_pool/LeagueBand.tsx';
import { MainHeader } from '../../../_pool/MainHeader.tsx';
import { AssistantButton } from './assistant/AssistantButton.tsx';
import styles from './manage.module.css';
import { ManagePopup } from './ManagePopup.tsx';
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
 *
 * From 68.75rem the tabs' pages open in a popup over the league's page, which the layout passes as
 * `behind` (#723). Both are drawn in the same request, so a save in Manage, which redraws the page,
 * brings the page behind the popup up to date too.
 */
export function ManageShell({
  user,
  pool,
  back,
  assistant = false,
  finished = false,
  behind,
  children,
}: Pick<PlayerPools, 'pool'> & {
  readonly user: CurrentUser;
  readonly back?: ManageBack;
  /** Offer the pool assistant (#370), when it is switched on. */
  readonly assistant?: boolean;
  /** The pool's season is over, so nothing in it can change. */
  readonly finished?: boolean;
  /** The league's page, drawn under the popup from 68.75rem. It can't be used while Manage is open. */
  readonly behind?: ReactNode;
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
  const table = poolHref(pool.poolId, 'table');
  return (
    <div className={styles.screen}>
      {behind !== undefined && (
        <div className={styles.behind} inert>
          {behind}
        </div>
      )}
      <div className={behind === undefined ? undefined : styles.untilPopup}>
        {header('phone')}
        <LeagueBand league={leagueOf(pool)} active="manage" width="manage" />
      </div>
      {/* Tabs on top on phones; a menu on the left on wide screens (#557), in a popup from 68.75rem. */}
      <ManagePopup
        className={[styles.body, behind !== undefined && styles.popup].filter(Boolean).join(' ')}
        closeHref={table}
        labelledBy="manage-title"
      >
        {behind !== undefined && (
          <div className={styles.popupHead}>
            <h2 id="manage-title" className={styles.popupTitle} dir="auto">
              Manage {pool.poolName}
            </h2>
            <AppLink href={table} className={styles.close} aria-label="Close Manage">
              <Icon name="close" />
            </AppLink>
          </div>
        )}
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
      </ManagePopup>
      <div className={styles.bottomBar}>
        {assistant && <AssistantButton poolId={pool.poolId} poolName={pool.poolName} />}
        <BottomNav items={mainTabs} active="leagues" linkAs={AppLink} />
      </div>
    </div>
  );
}
