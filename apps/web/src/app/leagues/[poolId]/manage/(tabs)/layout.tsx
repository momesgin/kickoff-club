import { notFound } from 'next/navigation';

import { offersAssistant } from '../../../../../lib/assistant/server.ts';
import { requireUser } from '../../../../../lib/auth/server.ts';
import { isPoolFinished } from '../../../../../lib/pools/finished.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import { TableScreen } from '../../table/TableScreen.tsx';
import { ManageShell } from '../ManageShell.tsx';

/**
 * Matchweek, Members and Settings share this frame. It stays on screen when you switch between
 * them, so the tabs can slide (#295). Each page still checks who may see it. From 68.75rem they
 * open in a popup over the league's table (#723), drawn here with them.
 */
export default async function ManageTabsLayout({
  params,
  children,
}: LayoutProps<'/leagues/[poolId]/manage'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const loaded = await loadPool(user.id, poolId);
  if (loaded.pool.role === 'player') notFound();
  const finished = await isPoolFinished(loaded.pool.poolId);
  return (
    <ManageShell
      user={user}
      {...loaded}
      assistant={offersAssistant(loaded.pool.role)}
      finished={finished}
      behind={<TableScreen poolId={loaded.pool.poolId} behind />}
    >
      {children}
    </ManageShell>
  );
}
