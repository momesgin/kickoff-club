import { z } from 'zod';

const postgresUrl = z
  .url({ protocol: /^postgres(ql)?$/, error: 'DATABASE_URL must be a postgres:// URL' })
  .describe('Postgres connection string');

const dbEnvSchema = z.object({
  DATABASE_URL: postgresUrl,
});

export type DbEnv = z.infer<typeof dbEnvSchema>;

/**
 * Reads and validates the database settings. Call it once at startup so a missing or malformed
 * variable stops the process with a clear message instead of failing on the first query.
 */
export const loadDbEnv = (source: Record<string, string | undefined> = process.env): DbEnv => {
  const result = dbEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid database environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
};
