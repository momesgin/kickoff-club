import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { run as runProgram } from '../run.ts';

import type { Run } from '../run.ts';

const sqlFolder = resolve(dirname(fileURLToPath(import.meta.url)), '../../sql');

export interface DumpOptions {
  /** The database to copy, over a direct connection. */
  readonly url: string;
  /** An empty folder for the dump and the table lists. */
  readonly workFolder: string;
  /** The Postgres image whose tools are used. Its major version must match the server's. */
  readonly image: string;
  readonly run?: Run;
}

export interface Dump {
  readonly file: string;
  /** What `sql/tables.sql` printed for the database at the moment of the dump. */
  readonly tables: string;
}

// Neither container keeps logs: a server's log can hold rows.
const mounts = (workFolder: string) => [
  '--log-driver=none',
  `--volume=${workFolder}:/work`,
  `--volume=${sqlFolder}:/sql:ro`,
];

const PSQL = 'psql --no-psqlrc --no-align --tuples-only --quiet --set=ON_ERROR_STOP=1';

/** Dumps the whole database to one file, in Postgres's custom format. */
export const dumpDatabase = async ({
  url,
  workFolder,
  image,
  run = runProgram,
}: DumpOptions): Promise<Dump> => {
  const inContainer = (script: string) =>
    run(
      'docker',
      [
        'run',
        '--rm',
        '--network=host',
        // So that the files it writes belong to us.
        `--user=${String(process.getuid?.() ?? 0)}:${String(process.getgid?.() ?? 0)}`,
        // By name only, which keeps the connection string out of the command line.
        '--env=SOURCE_URL',
        '--env=PGCONNECT_TIMEOUT=30',
        ...mounts(workFolder),
        image,
        'sh',
        '-c',
        script,
      ],
      { SOURCE_URL: url },
    );

  const versions = await inContainer(
    `${PSQL} --command='show server_version_num' "$SOURCE_URL" && pg_dump --version`,
  );
  const [server = '', client = ''] = versions.trim().split('\n');
  const serverMajor = Math.floor(Number(server) / 10_000);
  const clientMajor = Number(/(\d+)/.exec(client)?.[1]);
  if (serverMajor !== clientMajor) {
    throw new Error(
      `The database runs Postgres ${String(serverMajor)} but ${image} has ${String(clientMajor)}. Use the image of the same version in backup.yml.`,
    );
  }

  await inContainer(`${PSQL} --file=/sql/dump.sql "$SOURCE_URL"`);
  return {
    file: `${workFolder}/copy.dump`,
    tables: await readFile(`${workFolder}/source.txt`, 'utf8'),
  };
};

/**
 * Restores a dump into a new, empty Postgres server and lists its tables. The server has no
 * network, and is thrown away afterwards.
 */
export const restoreDump = async ({
  workFolder,
  image,
  run = runProgram,
}: Omit<DumpOptions, 'url'>): Promise<string> => {
  const server = `kickoff-restore-${randomUUID()}`;
  const inServer = (...command: string[]) => run('docker', ['exec', server, ...command]);
  try {
    await run('docker', [
      'run',
      '--detach',
      '--rm',
      `--name=${server}`,
      '--network=none',
      '--env=POSTGRES_HOST_AUTH_METHOD=trust',
      ...mounts(workFolder),
      image,
    ]);
    await untilReady(() => inServer('pg_isready', '--host=127.0.0.1', '--username=postgres'));
    // The roles in the dump belong to the real host, so owners and grants are left out.
    await inServer(
      'pg_restore',
      '--username=postgres',
      '--dbname=postgres',
      '--exit-on-error',
      '--no-owner',
      '--no-privileges',
      '/work/copy.dump',
    );
    return await inServer('sh', '-c', `${PSQL} --username=postgres --file=/sql/tables.sql`);
  } finally {
    await run('docker', ['rm', '--force', '--volumes', server]).catch(() => undefined);
  }
};

const untilReady = async (check: () => Promise<unknown>) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await check();
      return;
    } catch (error) {
      if (attempt === 60) throw error;
      await sleep(500);
    }
  }
};
