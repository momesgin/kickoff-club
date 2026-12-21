/** Hosts of a database on this computer. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Stops a script that makes fake test data unless the database is on this computer, so it can't
 * reach the live database by mistake. Returns the host, to print.
 */
export const assertLocalDatabase = (databaseUrl: string): string => {
  const host = new URL(databaseUrl).hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `This makes fake test data, so it only runs against a database on this computer, not ${host}.`,
    );
  }
  return host;
};
