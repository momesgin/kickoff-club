import { connectPglite } from '../adapters/pglite.ts';
import { migrationsFolder } from '../paths.ts';

import type { DatabaseConnection } from '../database.ts';

/**
 * A fresh in-memory database with every migration applied. Create one per test file and close it
 * in `afterAll`.
 */
export const createTestDatabase = async (): Promise<DatabaseConnection> => {
  const connection = connectPglite();
  await connection.migrate(migrationsFolder);
  return connection;
};

export { fixtures } from './fixtures.ts';
// Temporary, to measure CI with no saved results.
