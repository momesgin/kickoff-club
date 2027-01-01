import 'server-only';

import {
  findComparison,
  listPoolLogoVersions,
  listRoundMatches,
  listRoundPicks,
  listSeasonRounds,
  listTeamLogoVersions,
} from '@kickoff/db';
import { z } from 'zod';

import { database } from '../db.ts';
import { withTeamLogos } from '../pools/team-logos.ts';
import { summariseRounds } from '../results/view.ts';
import { finishedRounds, headToHead, pickDuels } from './view.ts';

import type { CurrentUser } from '../auth/session.ts';
import type { CompareView } from './view.ts';
import type { PlayerPool } from '@kickoff/db';

/**
 * You against another player of the league (#597), for the page and the popup over the table
 * (#709). Null when there is no such other player. Only rounds past their deadline are in it, so
 * it never shows a pick early.
 */
export const loadCompareView = async (
  user: Pick<CurrentUser, 'name' | 'timeZone'>,
  pool: PlayerPool,
  them: string,
): Promise<CompareView | null> => {
  const you = pool.membershipId;
  if (them === you || !z.uuid().safeParse(them).success) return null;
  const { db } = database();
  const comparison = await findComparison(db, { poolId: pool.poolId, you, them });
  if (!comparison) return null;

  const theirName = comparison.name ?? comparison.placeholderName ?? 'A player';
  const roundLabel = pool.roundLabel;
  const rounds = summariseRounds(await listSeasonRounds(db, pool.seasonId), new Date());
  const latestId = comparison.rounds.at(-1)?.roundId;
  const latest = rounds.find((round) => round.id === latestId && round.state !== 'sealed');
  if (latest === undefined) return { theirName, roundLabel };

  const finished = finishedRounds(comparison.rounds, rounds);
  const [matches, logos, ownLogos, picks] = await Promise.all([
    listRoundMatches(db, latest.id),
    listPoolLogoVersions(db, pool.poolId),
    listTeamLogoVersions(db),
    listRoundPicks(db, pool.poolId, latest.id, [you, them]),
  ]);
  return {
    theirName,
    roundLabel,
    shared: {
      yourName: user.name,
      finished: finished.length,
      totals: headToHead(finished, pool.pickStyle),
      latest: latest.number,
      duels: pickDuels({
        round: latest,
        matches: withTeamLogos(matches, pool.poolId, logos, ownLogos),
        picks,
        pickStyle: pool.pickStyle,
        pointsPerCorrectPick: comparison.pointsPerCorrectPick,
        you,
        them,
        timeZone: user.timeZone,
      }),
    },
  };
};
