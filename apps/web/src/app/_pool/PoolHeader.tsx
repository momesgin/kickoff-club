'use client';

import { AppHeader, Divider, Icon, PoolLogo, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import { AppLink, playerTabs } from '../../lib/nav.tsx';
import { poolHref } from '../../lib/pools/current.ts';
import styles from './pool-header.module.css';

import type { TabId } from '../../lib/nav.tsx';
import type { PoolLogoView } from '../../lib/pools/pool-logo.ts';

export interface PoolHeaderProps {
  readonly user: { readonly name: string };
  /** The pool the tabs show. */
  readonly current: {
    readonly poolId: string;
    readonly poolName: string;
    /** The pool's logo, shown before its name. */
    readonly logo: PoolLogoView;
    /** Runs the pool: the tabs add Manage. */
    readonly admin?: boolean;
  };
  /** Every pool the player is in, the current one included. */
  readonly pools: readonly {
    readonly poolId: string;
    readonly poolName: string;
    readonly logo: PoolLogoView;
  }[];
  /** The current tab, or `profile` on the profile pages. */
  readonly active: TabId | 'profile';
  /** The page title's dark band follows on phones, so it draws the lime edge there. */
  readonly bandBelow?: 'phone';
}

/**
 * The header of the pool pages with its switcher (Penpot `overlay / pool-switcher`): a bottom
 * sheet on phones and a dropdown under the pool pill on wide screens, listing the player's pools,
 * a way to create one (#305) and a way to all of them. Switching keeps the tab the player is on.
 */
export function PoolHeader({ user, current, pools, active, bandBelow }: PoolHeaderProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
  };
  // Switching from Manage lands on the other pool's picks: you may not run that one.
  const to = active === 'profile' || active === 'manage' ? 'picks' : active;

  return (
    <>
      <AppHeader
        poolName={current.poolName}
        poolLogo={current.logo}
        user={{ name: user.name, href: '/profile' }}
        tabs={playerTabs(current.poolId, current.admin)}
        active={active}
        bandBelow={bandBelow}
        homeHref="/pools"
        onPoolClick={() => {
          setOpen(true);
        }}
        poolMenuOpen={open}
        poolButtonRef={buttonRef}
        linkAs={AppLink}
      />
      <Sheet
        open={open}
        onClose={close}
        title="Switch pool"
        anchorRef={buttonRef}
        hideTitleWhenAnchored
      >
        {pools.map((pool) => (
          <SheetItem
            key={pool.poolId}
            href={poolHref(pool.poolId, to)}
            linkAs={AppLink}
            current={pool.poolId === current.poolId}
            leading={<PoolLogo {...pool.logo} />}
          >
            {pool.poolName}
          </SheetItem>
        ))}
        <Divider />
        <SheetItem
          href="/pools/new"
          linkAs={AppLink}
          leading={
            <span className={styles.newPool}>
              <Icon name="plus" />
            </span>
          }
        >
          Create a pool
        </SheetItem>
        <SheetItem href="/pools" linkAs={AppLink}>
          All pools
        </SheetItem>
      </Sheet>
    </>
  );
}
