'use client';

import { SubTabs } from '@kickoff/ui';
import { useSelectedLayoutSegment } from 'next/navigation';

import { AppLink } from '../../../../lib/nav.tsx';

export type ManageTab = 'matchweek' | 'members' | 'settings' | 'activity';

/**
 * Matchweek, Members, Settings and Activity. The shared layout keeps these on screen between the
 * pages, so the picked box slides to the new tab (#295). The current tab comes from the URL.
 */
export function ManageTabs({
  poolId,
  admin,
}: {
  readonly poolId: string;
  readonly admin: boolean;
}) {
  const active = (useSelectedLayoutSegment() ?? 'matchweek') as ManageTab;
  const base = `/leagues/${poolId}/manage`;
  return (
    <SubTabs
      label="Manage"
      items={[
        { id: 'matchweek', label: 'Matchweek', href: `${base}/matchweek` },
        { id: 'members', label: 'Members', href: `${base}/members` },
        ...(admin
          ? [{ id: 'settings' as const, label: 'Settings', href: `${base}/settings` }]
          : []),
        { id: 'activity', label: 'Activity', href: `${base}/activity` },
      ]}
      active={active}
      linkAs={AppLink}
    />
  );
}
