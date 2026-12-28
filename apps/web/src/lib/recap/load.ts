import {
  isRescoreDue,
  listRoundBoardPage,
  listScoredRounds,
  listSeasonRounds,
  listSeasonTablePage,
  listStandingsOf,
} from '@kickoff/db';

import { summariseRounds } from '../results/view.ts';
import { RECAP_ROWS, RECAP_WINNERS, recapPicture, recapRound } from './view.ts';

import type { RecapPicture } from './view.ts';
import type { Database, PlayerPool } from '@kickoff/db';

/**
 * The recap an admin can share for the league's latest matchweek (#599). Undefined until that
 * matchweek is finished and in the table, and in a competition league, where players are
 * strangers. It reads points and places only, never a pick. The caller checks who is asking.
 */
export const loadRecap = async (
  db: Database,
  pool: Pick<
    PlayerPool,
    'poolId' | 'poolName' | 'poolKind' | 'seasonId' | 'roundLabel' | 'pickStyle'
  >,
  now: Date,
): Promise<RecapPicture | undefined> => {
  if (pool.poolKind === 'competition') return undefined;
  const [seasonRounds, scored, changing] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    listScoredRounds(db, pool.poolId),
    // A result came in that the table doesn't hold yet: the picture would show old points.
    isRescoreDue(db, pool.poolId),
  ]);
  const round = recapRound(summariseRounds(seasonRounds, now), scored);
  if (round === undefined || changing) return undefined;

  const [board, table] = await Promise.all([
    listRoundBoardPage(db, pool.poolId, round.id, { limit: RECAP_WINNERS, offset: 0 }),
    listSeasonTablePage(db, pool.poolId, round.id, { limit: RECAP_ROWS, offset: 0 }),
  ]);
  const previous = scored.at(-2);
  const before =
    previous &&
    (await listStandingsOf(
      db,
      pool.poolId,
      [previous.roundId],
      table.map((row) => row.membershipId),
    ));

  return recapPicture({
    league: pool.poolName,
    round: `${pool.roundLabel} ${String(round.number)}`,
    pickStyle: pool.pickStyle,
    board,
    table,
    ...(before && { previousRanks: new Map(before.map((row) => [row.membershipId, row.rank])) }),
    counted:
      seasonRounds
        .find((candidate) => candidate.id === round.id)
        ?.matches.filter((match) => match.status === 'finished').length ?? 0,
  });
};
