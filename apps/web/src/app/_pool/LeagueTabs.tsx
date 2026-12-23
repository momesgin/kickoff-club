'use client';

import { SubTabs } from '@kickoff/ui';
import { useEffect, useState } from 'react';

import { AppLink, leagueTabs } from '../../lib/nav.tsx';

import type { LeagueTabId } from '../../lib/nav.tsx';

/**
 * The tab that was showing when a league tab was tapped. Each tab is its own page, so the tabs
 * start again on the next page; this lets them start on the old tab and slide to the new one.
 * Set on a tap only, in the browser, and read once.
 */
let tappedFrom: { readonly poolId: string; readonly tab: LeagueTabId } | undefined;

export interface LeagueTabsProps {
  readonly poolId: string;
  /** The league's name, read by screen readers. */
  readonly label: string;
  readonly admin: boolean;
  /** The tab this page is. */
  readonly active: LeagueTabId;
}

/**
 * Table, Picks, and Manage for admins. After a tap on another tab, the next page's tabs show the
 * old tab for one frame and then the new one, so the picked box slides across like Manage's own
 * tabs do (#295). Reduced motion turns the slide off in SubTabs.
 */
export function LeagueTabs({ poolId, label, admin, active }: LeagueTabsProps) {
  const [shown, setShown] = useState<LeagueTabId>(() =>
    tappedFrom?.poolId === poolId ? tappedFrom.tab : active,
  );

  useEffect(() => {
    tappedFrom = undefined;
    if (shown === active) return;
    // One frame on the old tab first, so the browser has a place to slide from.
    const frame = requestAnimationFrame(() => {
      setShown(active);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [shown, active]);

  const items = leagueTabs(poolId, admin);
  return (
    <div
      onClickCapture={(event) => {
        const link = (event.target as Element).closest('a');
        const tapped = items.find((item) => item.href === link?.getAttribute('href'));
        if (tapped && tapped.id !== active) tappedFrom = { poolId, tab: active };
      }}
    >
      <SubTabs label={label} items={items} active={shown} linkAs={AppLink} />
    </div>
  );
}
