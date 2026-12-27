import {
  assertLocalDatabase,
  clearOpenPicks,
  connectNodePostgres,
  deleteTeamLogos,
  leavePublicLeagues,
  loadDbEnv,
  makeCompetitionAdmin,
  saveTestLeagueLogo,
  saveTestTeamLogos,
  schema,
  setImportedPlayer,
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
    /** Save these as the team images, for a scene that starts with them. */
    readonly badges?: readonly { readonly teamId: string; readonly png: Buffer }[];
    /** Save this as the logo of Office Picks, so it doesn't look like the other league. */
    readonly leagueLogo?: Buffer;
    /** Leave Office Picks with one imported player by this name, for the assistant to rename. */
    readonly importedPlayer?: string;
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
    if (options.badges) {
      await saveTestTeamLogos(connection.db, {
        email,
        logos: options.badges.map(({ teamId, png }) => ({
          teamId,
          image: new Uint8Array(png),
          contentType: 'image/png',
        })),
        now: new Date(),
      });
    }
    if (options.leagueLogo) {
      await saveTestLeagueLogo(connection.db, {
        email,
        png: new Uint8Array(options.leagueLogo),
        now: new Date(),
      });
    }
    if (options.importedPlayer !== undefined) {
      await setImportedPlayer(connection.db, { name: options.importedPlayer, now: new Date() });
    }
  } finally {
    await connection.close();
  }
};

/** The season's clubs, to draw a badge for each. */
export const listTeams = async () => {
  const { DATABASE_URL } = loadDbEnv();
  assertLocalDatabase(DATABASE_URL);
  const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
  try {
    return await connection.db.select().from(schema.teams).orderBy(schema.teams.name);
  } finally {
    await connection.close();
  }
};
