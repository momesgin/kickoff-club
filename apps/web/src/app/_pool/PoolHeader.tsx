'use client';

import { AppHeader, Divider, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import { AppLink, playerTabs } from '../../lib/nav.tsx';
import { openPoolHref } from '../../lib/pools/current.ts';

import type { TabId } from '../../lib/nav.tsx';

export interface PoolHeaderProps {
  readonly user: { readonly name: string };
  /** The pool the tabs show. */
  readonly current: { readonly poolId: string; readonly poolName: string };
  /** Every pool the player is in, the current one included. */
  readonly pools: readonly { readonly poolId: string; readonly poolName: string }[];
  /** The current tab, or `profile` on the profile pages. */
  readonly active: TabId | 'profile';
}

/**
 * The header of the pool pages with its switcher (Penpot `overlay / pool-switcher`): a bottom
 * sheet on phones and a dropdown under the pool pill on wide screens, listing the player's pools
 * and a way to all of them. Switching keeps the tab the player is on.
 */
export function PoolHeader({ user, current, pools, active }: PoolHeaderProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
  };
  const to = active === 'profile' ? 'picks' : active;

  return (
    <>
      <AppHeader
        poolName={current.poolName}
        user={{ name: user.name, href: '/profile' }}
        tabs={playerTabs}
        active={active}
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
        {/* Plain links, not next/link: a prefetch of the switch route would switch pool. */}
        {pools.map((pool) => (
          <SheetItem
            key={pool.poolId}
            href={openPoolHref(pool.poolId, to)}
            current={pool.poolId === current.poolId}
          >
            {pool.poolName}
          </SheetItem>
        ))}
        <Divider />
        <SheetItem href="/pools" linkAs={AppLink}>
          All pools
        </SheetItem>
      </Sheet>
    </>
  );
}
