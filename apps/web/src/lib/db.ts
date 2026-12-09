import 'server-only';

import { connectNodePostgres } from '@kickoff/db';

import { env } from '../env.ts';

import type { DatabaseConnection } from '@kickoff/db';

// One pool per server process. In development, Next.js reloads modules on every change, so the
// pool is kept on globalThis to avoid opening a new one each time.
const globalForDb = globalThis as typeof globalThis & { kickoffDb?: DatabaseConnection };

export const database = (): DatabaseConnection =>
  (globalForDb.kickoffDb ??= connectNodePostgres(env().DATABASE_URL));
