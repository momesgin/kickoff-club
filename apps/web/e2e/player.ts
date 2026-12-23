import { fileURLToPath } from 'node:url';

/** The admin of the demo leagues, as in `db:test-data --admin mo@example.com --admin-name Mo`. */
export const player = {
  email: 'mo@example.com',
  name: 'Mo',
  timeZone: 'America/Vancouver',
} as const;

/** Where global setup keeps the player's signed-in session for the tests. Git-ignored. */
export const storageStatePath = fileURLToPath(new URL('.auth/player.json', import.meta.url));

/** What the app prints while the tests run, sign-in emails included. Git-ignored. */
export const appLogPath = fileURLToPath(new URL('.auth/app.log', import.meta.url));
