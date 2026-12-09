import { listPoolSummaries } from '@kickoff/db';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';

/** What every profile sub-page needs: the person and the pool name for the desktop header. */
export const loadSubpage = async () => {
  const user = await requireUser();
  const [first] = await listPoolSummaries(database().db, user.id);
  return { user, poolName: first?.poolName ?? null };
};
