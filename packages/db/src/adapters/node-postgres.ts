import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

import * as schema from '../schema/index.ts';

import type { DatabaseConnection } from '../database.ts';

export interface NodePostgresOptions {
  /** Most connections the pool opens. Keep it low on serverless, where each instance has its own. */
  readonly maxConnections?: number;
}

/**
 * Connects through node-postgres, which speaks the standard Postgres protocol. It works with any
 * host (Neon, Supabase, RDS, Docker), so switching provider is a change of connection string.
 */
export const connectNodePostgres = (
  connectionString: string,
  { maxConnections = 5 }: NodePostgresOptions = {},
): DatabaseConnection => {
  const pool = new Pool({ connectionString, max: maxConnections });
  const db = drizzle({ client: pool, schema });
  let closed = false;

  return {
    db,
    migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
    close: async () => {
      if (closed) return;
      closed = true;
      await pool.end();
    },
  };
};
