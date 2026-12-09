import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { migrationsFolder } from '../paths.ts';

const { DATABASE_URL, DATABASE_URL_UNPOOLED } = loadDbEnv();
const connection = connectNodePostgres(DATABASE_URL_UNPOOLED ?? DATABASE_URL, {
  maxConnections: 1,
});

try {
  await connection.migrate(migrationsFolder);
  process.stdout.write('Migrations applied.\n');
} finally {
  await connection.close();
}
