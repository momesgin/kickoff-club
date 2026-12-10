import 'server-only';

import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { importEnabled } from '../../../../../lib/import/server.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';

/** The signed-in admin and their pools; not found for anyone else, or with import turned off. */
export const loadImport = async (poolId: string) => {
  const user = await requireUser();
  const loaded = await loadPool(user.id, poolId);
  if (loaded.pool.role !== 'admin' || !importEnabled()) notFound();
  return { user, loaded };
};
