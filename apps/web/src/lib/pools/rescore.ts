import { computeStandings } from '@kickoff/core';
import {
  clearRescore,
  listPoolsToRescore,
  loadPoolScoring,
  readRescoreVersion,
  saveStandings,
  type Database,
} from '@kickoff/db';

/** Works a pool's whole table out again from its revealed picks. Returns how many rows changed. */
export const rescorePool = async (db: Database, poolId: string): Promise<number> => {
  const version = await readRescoreVersion(db, poolId);
  const input = await loadPoolScoring(db, poolId);
  if (input === null || version === null) return 0;
  const changed = await saveStandings(db, poolId, computeStandings(input));
  await clearRescore(db, poolId, version);
  return changed;
};

/**
 * Works out again the tables that something changed for since they were last scored, each from
 * the earliest round that changed. Returns how many rows changed.
 */
export const rescoreChangedPools = async (db: Database): Promise<number> => {
  let changed = 0;
  for (const { poolId, fromRound, version } of await listPoolsToRescore(db)) {
    const input = await loadPoolScoring(db, poolId, fromRound);
    if (input !== null) {
      changed += await saveStandings(db, poolId, computeStandings(input), input.fromRound);
    }
    await clearRescore(db, poolId, version);
  }
  return changed;
};
