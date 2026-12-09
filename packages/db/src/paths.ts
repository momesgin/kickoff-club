import { fileURLToPath } from 'node:url';

/** Absolute path of the generated SQL migrations, so callers don't depend on their own cwd. */
export const migrationsFolder = fileURLToPath(new URL('../migrations', import.meta.url));
