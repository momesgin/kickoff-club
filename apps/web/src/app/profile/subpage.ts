import { listPlayerPools } from '@kickoff/db';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';

/** What every profile sub-page needs: the person, and whether the header shows the main tabs. */
export const loadSubpage = async () => {
  const user = await requireUser();
  const pools = await listPlayerPools(database().db, user.id);
  return { user, inLeague: pools.length > 0 };
};
