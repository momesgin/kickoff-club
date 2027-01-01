import { buttonClassName, headerBandClassName, Icon, PoolLogo } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';
import styles from './league-band.module.css';
import { LeagueMenu } from './LeagueMenu.tsx';
import { LeagueTabs } from './LeagueTabs.tsx';

import type { LeagueTabId } from '../../lib/nav.tsx';
import type { LeagueView } from '../../lib/pools/current.ts';
import type { LeagueMenuItem } from './LeagueMenu.tsx';
import type { Route } from 'next';
import type { ReactNode } from 'react';

export interface LeagueBandProps {
  readonly league: LeagueView;
  /** The league tab this page is. */
  readonly active: LeagueTabId;
  /** Sits right after the league's name, e.g. the Live badge. */
  readonly badge?: ReactNode;
  /** A short line at the end of the row, e.g. "After Matchweek 16". */
  readonly aside?: ReactNode;
  /**
   * How wide the page's column is on wide screens, so the band lines up with it. Manage is narrow
   * up to 64rem and wide from there, where its menu sits beside the page (#557). `side` is the
   * Table page, wider from 68.75rem, where its picks sit beside the table (#723).
   */
  readonly width?: 'narrow' | 'wide' | 'manage' | 'side';
  /**
   * The player's leagues. From 68.75rem a menu of them sits beside the name, in place of the back
   * link to Leagues, with Invite and Manage buttons for admins at the end of the row (#723).
   */
  readonly leagues?: readonly LeagueMenuItem[];
  /** A line under the name from 68.75rem: "10 players · Home or Away picks · You are admin". */
  readonly meta?: string;
  /** Keep the tabs from 68.75rem. The Table page leaves them out there: its picks are beside it. */
  readonly wideTabs?: boolean;
}

/**
 * The top of a league's pages (#446): a back link to Leagues, the league's logo and name, and its
 * tabs (Table, Picks, and Manage for admins), which slide to the new tab after a tap. On phones the
 * name sits in the dark band under the header; the tabs follow on the page.
 */
export function LeagueBand({
  league,
  active,
  badge,
  aside,
  width = 'wide',
  leagues,
  meta,
  wideTabs = true,
}: LeagueBandProps) {
  const sized =
    width === 'wide' || width === 'side'
      ? [styles.wide, width === 'side' && styles.side].filter(Boolean).join(' ')
      : [styles.narrow, width === 'manage' && styles.manage].filter(Boolean).join(' ');
  const manage = `/leagues/${league.poolId}/manage`;
  return (
    <>
      <div className={[styles.band, headerBandClassName('phone')].join(' ')}>
        <div className={[styles.inner, sized].join(' ')}>
          <AppLink
            href="/leagues"
            className={[styles.back, leagues !== undefined && styles.backUntilSide]
              .filter(Boolean)
              .join(' ')}
          >
            <Icon name="chevron-left" />
            Leagues
          </AppLink>
          <div className={styles.row}>
            <span className={styles.logo}>
              <PoolLogo {...league.logo} />
            </span>
            <h1 className={styles.title} dir="auto">
              {league.poolName}
            </h1>
            {leagues !== undefined && (
              <span className={styles.fromSide}>
                <LeagueMenu
                  current={league.poolId}
                  // Only what the menu shows goes to the browser, not the rest of each pool row.
                  leagues={leagues.map(({ poolId, poolName }) => ({ poolId, poolName }))}
                />
              </span>
            )}
            {badge}
            {aside !== undefined && <p className={styles.aside}>{aside}</p>}
            {leagues !== undefined && league.admin && (
              <span className={[styles.actions, styles.fromSide].join(' ')}>
                <AppLink
                  href={`${manage}/members?invite=1` as Route}
                  className={buttonClassName({ kind: 'secondary' })}
                >
                  Invite
                </AppLink>
                <AppLink
                  href={`${manage}/matchweek` as Route}
                  className={buttonClassName({ kind: 'secondary' })}
                >
                  Manage
                </AppLink>
              </span>
            )}
          </div>
          {meta !== undefined && <p className={[styles.meta, styles.fromSide].join(' ')}>{meta}</p>}
        </div>
      </div>
      <div
        className={[styles.tabs, sized, !wideTabs && styles.tabsUntilSide]
          .filter(Boolean)
          .join(' ')}
      >
        <LeagueTabs
          poolId={league.poolId}
          label={league.poolName}
          admin={league.admin}
          active={active}
        />
      </div>
    </>
  );
}
