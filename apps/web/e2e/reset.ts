import { assertLocalDatabase, clearOpenPicks, connectNodePostgres, loadDbEnv } from '@kickoff/db';

/**
 * Deletes the player's picks for the open week, straight in the local database, so a test starts
 * from an empty week. The app can't do it: picks are sealed, so a pick saved from another browser
 * shows as saved but can't be seen or cleared there.
 */
export const clearOpenWeek = async (email: string) => {
  const { DATABASE_URL } = loadDbEnv();
  assertLocalDatabase(DATABASE_URL);
  const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
  try {
    await clearOpenPicks(connection.db, email);
  } finally {
    await connection.close();
  }
};
