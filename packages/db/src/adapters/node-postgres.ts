import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

import * as schema from '../schema/index.ts';

import type { DatabaseConnection } from '../database.ts';

export interface NodePostgresOptions {
  /** Most connections the pool opens. Keep it low on serverless, where each instance has its own. */
  readonly maxConnections?: number;
  /** How long an unused connection stays open. Short on serverless, so idle instances let go. */
  readonly idleTimeoutMs?: number;
  /** Called once with the new pool, e.g. so the host can close idle connections before it sleeps. */
  readonly onPoolCreated?: (pool: Pool) => void;
}

/**
 * Connects through node-postgres, which speaks the standard Postgres protocol. It works with any
 * host (Neon, Supabase, RDS, Docker), so switching provider is a change of connection string.
 */
export const connectNodePostgres = (
  connectionString: string,
  { maxConnections = 5, idleTimeoutMs = 10_000, onPoolCreated }: NodePostgresOptions = {},
): DatabaseConnection => {
  const pool = new Pool({
    connectionString,
    max: maxConnections,
    idleTimeoutMillis: idleTimeoutMs,
  });
  onPoolCreated?.(pool);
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
