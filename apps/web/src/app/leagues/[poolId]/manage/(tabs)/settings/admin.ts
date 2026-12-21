import 'server-only';

import { findPoolSettings } from '@kickoff/db';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { loadPool } from '../../../../../../lib/pools/server.ts';

/**
 * This pool's settings and kind (a private league, or a competition league like EPL), for its
 * admin; not found for anyone else.
 */
export const loadSettings = async (poolId: string) => {
  const user = await requireUser();
  const loaded = await loadPool(user.id, poolId);
  if (loaded.pool.role !== 'admin') notFound();
  const settings = await findPoolSettings(database().db, poolId);
  if (!settings) notFound();
  return { settings, kind: loaded.pool.poolKind };
};
