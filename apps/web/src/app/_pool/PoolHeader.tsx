'use client';

import { AppHeader, Divider, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import { AppLink, playerTabs } from '../../lib/nav.tsx';
import { poolHref } from '../../lib/pools/current.ts';

import type { TabId } from '../../lib/nav.tsx';

export interface PoolHeaderProps {
  readonly user: { readonly name: string };
  /** The pool the tabs show. */
  readonly current: {
    readonly poolId: string;
    readonly poolName: string;
    /** Runs the pool: the switcher adds the admin's tools. */
    readonly admin?: boolean;
  };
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
        tabs={playerTabs(current.poolId)}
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
        {pools.map((pool) => (
          <SheetItem
            key={pool.poolId}
            href={poolHref(pool.poolId, to)}
            linkAs={AppLink}
            current={pool.poolId === current.poolId}
          >
            {pool.poolName}
          </SheetItem>
        ))}
        <Divider />
        {current.admin && (
          <SheetItem href={`/pools/${current.poolId}/invite`} linkAs={AppLink}>
            Invite players
          </SheetItem>
        )}
        <SheetItem href="/pools" linkAs={AppLink}>
          All pools
        </SheetItem>
      </Sheet>
    </>
  );
}
