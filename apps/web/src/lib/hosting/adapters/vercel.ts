import 'server-only';

import { attachDatabasePool } from '@vercel/functions';

type Pool = Parameters<typeof attachDatabasePool>[0];

/**
 * Vercel keeps a function instance alive between requests, then suspends it. Attaching the pool
 * lets Vercel close idle connections just before that, so suspended instances don't hold
 * database connections open. Off Vercel this does nothing.
 */
export const releaseIdleConnectionsOnSuspend = (pool: Pool): void => {
  attachDatabasePool(pool);
};
