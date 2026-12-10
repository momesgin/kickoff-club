import { requireUser } from '../../lib/auth/server.ts';
import { switcherOf } from '../../lib/pools/current.ts';
import { loadCurrentPool } from '../../lib/pools/server.ts';

/** What every profile sub-page needs: the person and their pools for the desktop header. */
export const loadSubpage = async () => {
  const user = await requireUser();
  const { pools, pool } = await loadCurrentPool(user.id);
  return { user, switcher: pool ? switcherOf(pools, pool) : null };
};
