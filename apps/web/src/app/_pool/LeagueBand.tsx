import { headerBandClassName, Icon, PoolLogo } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';
import styles from './league-band.module.css';
import { LeagueTabs } from './LeagueTabs.tsx';

import type { LeagueTabId } from '../../lib/nav.tsx';
import type { LeagueView } from '../../lib/pools/current.ts';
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
   * up to 64rem and wide from there, where its menu sits beside the page (#557).
   */
  readonly width?: 'narrow' | 'wide' | 'manage';
}

/**
 * The top of a league's pages (#446): a back link to Leagues, the league's logo and name, and its
 * tabs (Table, Picks, and Manage for admins), which slide to the new tab after a tap. On phones the
 * name sits in the dark band under the header; the tabs follow on the page.
 */
export function LeagueBand({ league, active, badge, aside, width = 'wide' }: LeagueBandProps) {
  const sized =
    width === 'wide'
      ? styles.wide
      : [styles.narrow, width === 'manage' && styles.manage].filter(Boolean).join(' ');
  return (
    <>
      <div className={[styles.band, headerBandClassName('phone')].join(' ')}>
        <div className={[styles.inner, sized].join(' ')}>
          <AppLink href="/leagues" className={styles.back}>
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
            {badge}
            {aside !== undefined && <p className={styles.aside}>{aside}</p>}
          </div>
        </div>
      </div>
      <div className={[styles.tabs, sized].join(' ')}>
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
