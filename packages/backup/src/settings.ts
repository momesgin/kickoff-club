type Source = Readonly<Record<string, string | undefined>>;

/** Reads settings from the environment, and names every missing one at once. */
export const readSettings = <Name extends string>(
  names: readonly Name[],
  source: Source = process.env,
): Record<Name, string> => {
  const missing = names.filter((name) => !source[name]);
  if (missing.length > 0) {
    throw new Error(
      `Backups are not set up yet. Missing in GitHub's production environment: ${missing.join(', ')}. See "Database backups" in docs/deployment.md.`,
    );
  }
  return Object.fromEntries(names.map((name) => [name, source[name]])) as Record<Name, string>;
};

/** pg_dump needs one connection from start to end, which Neon's pooler doesn't promise. */
export const assertDirectConnection = (url: string): void => {
  if (!URL.canParse(url)) throw new Error('DATABASE_URL_UNPOOLED is not a connection string.');
  if (new URL(url).hostname.split('.')[0]?.endsWith('-pooler')) {
    throw new Error(
      'DATABASE_URL_UNPOOLED holds the pooled address ("-pooler" in the host name). Use the direct one.',
    );
  }
};

/** Stops a private key from ever being used here by mistake. */
export const assertPublicKey = (key: string): void => {
  if (!/^age1[a-z0-9]+$/.test(key)) {
    throw new Error('BACKUP_PUBLIC_KEY must be an age public key. It starts with "age1".');
  }
};
