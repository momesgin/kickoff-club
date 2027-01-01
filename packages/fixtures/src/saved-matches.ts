import { listMatchesBetween } from '@kickoff/db';

import type { FixturesProvider } from './provider.ts';
import type { Database } from '@kickoff/db';

/** Our own saved matches in the provider's shape, for when the provider fails (#737). */
export const savedMatches =
  (db: Database): FixturesProvider['matchesBetween'] =>
  (competitionCode, from, to) =>
    listMatchesBetween(
      db,
      competitionCode,
      new Date(`${from}T00:00:00.000Z`),
      new Date(`${to}T23:59:59.999Z`),
    );
