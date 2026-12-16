import 'server-only';

import { listPoolSummaries } from '@kickoff/db';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';

/** The signed-in admin, their pools and how many players this one has; not found for anyone else. */
export const loadDelete = async (poolId: string) => {
  const user = await requireUser();
  const loaded = await loadPool(user.id, poolId);
  if (loaded.pool.role !== 'admin') notFound();
  const summaries = await listPoolSummaries(database().db, user.id);
  const playerCount = summaries.find((summary) => summary.poolId === poolId)?.playerCount ?? 1;
  return { user, loaded, playerCount };
};
