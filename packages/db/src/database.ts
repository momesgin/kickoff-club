import type * as schema from './schema/index.ts';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

export type Schema = typeof schema;

/**
 * The query builder the rest of the app uses. It is Drizzle's driver-neutral Postgres type, so
 * code written against it runs on any adapter (node-postgres in the app, PGlite in tests).
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema>;

/** An open database plus the operations that depend on the driver behind it. */
export interface DatabaseConnection {
  readonly db: Database;
  /** Applies every migration in `migrationsFolder` that has not run yet. */
  migrate(migrationsFolder: string): Promise<void>;
  /** Closes the connection pool. Safe to call more than once. */
  close(): Promise<void>;
}
