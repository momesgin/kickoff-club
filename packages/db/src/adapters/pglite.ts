import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

import * as schema from '../schema/index.ts';

import type { DatabaseConnection } from '../database.ts';

/**
 * Runs Postgres in-process (compiled to WebAssembly) with nothing on disk. Each call gives a fresh,
 * empty database, which makes it a fast throwaway database for tests. Not for production.
 */
export const connectPglite = (): DatabaseConnection => {
  const client = new PGlite();
  const db = drizzle({ client, schema });

  return {
    db,
    migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
    close: async () => {
      if (!client.closed) await client.close();
    },
  };
};
