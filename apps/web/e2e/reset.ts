import {
  assertLocalDatabase,
  clearOpenPicks,
  connectNodePostgres,
  deleteTeamLogos,
  leavePublicLeagues,
  loadDbEnv,
  makeCompetitionAdmin,
  schema,
} from '@kickoff/db';

/**
 * Puts the player back where every test starts, straight in the local database: no picks for the
 * open week, and in none of the public leagues they don't run. The app can't clear the picks
 * itself: picks are sealed, so a pick saved from another browser shows as saved but can't be seen
 * or cleared there.
 */
export const resetPlayer = async (
  email: string,
  options: {
    /**
     * Also make the player EPL's admin, like the app's owner, and take every team image off, so
     * the scene can upload them again.
     */
    readonly teamImages?: boolean;
  } = {},
) => {
  const { DATABASE_URL } = loadDbEnv();
  assertLocalDatabase(DATABASE_URL);
  const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
  try {
    await clearOpenPicks(connection.db, email);
    await leavePublicLeagues(connection.db, email);
    if (options.teamImages) {
      await makeCompetitionAdmin(connection.db, { email, now: new Date() });
      const teams = await connection.db.select({ id: schema.teams.id }).from(schema.teams);
      await deleteTeamLogos(
        connection.db,
        teams.map((team) => team.id),
      );
    }
  } finally {
    await connection.close();
  }
};
