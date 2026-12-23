import {
  assertLocalDatabase,
  clearOpenPicks,
  connectNodePostgres,
  leavePublicLeagues,
  loadDbEnv,
} from '@kickoff/db';

/**
 * Puts the player back where every test starts, straight in the local database: no picks for the
 * open week, and in none of the public leagues they don't run. The app can't clear the picks
 * itself: picks are sealed, so a pick saved from another browser shows as saved but can't be seen
 * or cleared there.
 */
export const resetPlayer = async (email: string) => {
  const { DATABASE_URL } = loadDbEnv();
  assertLocalDatabase(DATABASE_URL);
  const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
  try {
    await clearOpenPicks(connection.db, email);
    await leavePublicLeagues(connection.db, email);
  } finally {
    await connection.close();
  }
};
