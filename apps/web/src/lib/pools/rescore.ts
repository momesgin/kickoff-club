import { computeStandings } from '@kickoff/core';
import { loadPoolScoring, saveStandings, type Database } from '@kickoff/db';

/** Works a pool's table out again from its revealed picks. Returns how many rows changed. */
export const rescorePool = async (db: Database, poolId: string): Promise<number> => {
  const input = await loadPoolScoring(db, poolId);
  return input === null ? 0 : saveStandings(db, poolId, computeStandings(input));
};
