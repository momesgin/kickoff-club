import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Absolute path of the generated SQL migrations, so callers don't depend on their own cwd. */
// Built with path functions rather than `new URL('../migrations', import.meta.url)`: bundlers
// treat that pattern as an asset import and fail when this package is used inside the web app.
export const migrationsFolder = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations');
