'use client';

import { Icon, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import { AppLink } from '../../lib/nav.tsx';
import { poolHref } from '../../lib/pools/current.ts';
import styles from './league-band.module.css';

/** One of the player's leagues, for the menu: nothing more than the link needs. */
export interface LeagueMenuItem {
  readonly poolId: string;
  readonly poolName: string;
}

/**
 * The button beside a league's name on wide screens (#723): a dropdown of the player's leagues,
 * the current one checked, in place of the back link to Leagues. The last row opens Leagues.
 */
export function LeagueMenu({
  current,
  leagues,
}: {
  readonly current: string;
  readonly leagues: readonly LeagueMenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.menuButton}
        aria-label="Your leagues"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="chevron-down" />
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title="Your leagues"
        anchorRef={buttonRef}
        hideTitleWhenAnchored
      >
        {leagues.map((league) => (
          <SheetItem
            key={league.poolId}
            href={poolHref(league.poolId, 'table')}
            linkAs={AppLink}
            current={league.poolId === current}
          >
            <span dir="auto">{league.poolName}</span>
          </SheetItem>
        ))}
        <SheetItem href="/leagues" linkAs={AppLink}>
          All leagues
        </SheetItem>
      </Sheet>
    </>
  );
}
