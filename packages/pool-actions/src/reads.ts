import {
  findCurrentRound,
  findPoolSettings,
  listMyRoundPicks,
  listPlayerPools,
  listPoolStandings,
  listRoundMatches,
  listRoundPicks,
  listSeasonRounds,
} from '@kickoff/db';

import { ActionError } from './context.ts';

import type { ActionContext } from './context.ts';
import type { PlayerPool } from '@kickoff/db';

/** The person's pool, or an error when they aren't an active member of it. */
const myPool = async ({ db, userId }: ActionContext, poolId: string): Promise<PlayerPool> => {
  const pool = (await listPlayerPools(db, userId)).find((entry) => entry.poolId === poolId);
  if (!pool)
    throw new ActionError('You are not in a league with that id. Use my_pools to list yours.');
  return pool;
};

/** The round asked for, or the one to pick now when no number is given. */
const pickRound = async (
  context: ActionContext,
  pool: PlayerPool,
  number: number | undefined,
): Promise<{ id: string; label: string }> => {
  if (number === undefined) {
    const current = await findCurrentRound(context.db, pool.seasonId, context.now());
    if (!current) throw new ActionError('This season has no fixtures yet.');
    return { id: current.id, label: `${pool.roundLabel} ${String(current.number)}` };
  }
  const round = (await listSeasonRounds(context.db, pool.seasonId)).find(
    (entry) => entry.number === number,
  );
  if (!round) throw new ActionError(`There is no ${pool.roundLabel} ${String(number)}.`);
  return { id: round.id, label: `${pool.roundLabel} ${String(number)}` };
};

export const myPools = async ({ db, userId }: ActionContext) =>
  (await listPlayerPools(db, userId)).map((pool) => ({
    poolId: pool.poolId,
    name: pool.poolName,
    role: pool.role,
    roundLabel: pool.roundLabel,
  }));

export const fixtures = async (context: ActionContext, poolId: string, round?: number) => {
  const pool = await myPool(context, poolId);
  const chosen = await pickRound(context, pool, round);
  const matches = await listRoundMatches(context.db, chosen.id);
  return {
    pool: pool.poolName,
    round: chosen.label,
    matches: matches.map((match) => ({
      home: match.home.name,
      away: match.away.name,
      kickoff: match.kickoffAt.toISOString(),
      status: match.status,
      score:
        match.result === null
          ? null
          : `${String(match.result.homeScore)}-${String(match.result.awayScore)}`,
    })),
  };
};

export const myPicks = async (context: ActionContext, poolId: string, round?: number) => {
  const pool = await myPool(context, poolId);
  const chosen = await pickRound(context, pool, round);
  const [matches, picks] = await Promise.all([
    listRoundMatches(context.db, chosen.id),
    listMyRoundPicks(context.db, context.userId, chosen.id),
  ]);
  const byMatch = new Map(picks.map((pick) => [pick.matchId, pick]));
  return {
    pool: pool.poolName,
    round: chosen.label,
    // Picks are sealed in the browser, so even the server can't read a side before the deadline.
    note:
      pool.pickStyle === 'home_away'
        ? 'A pick’s side shows only after the deadline, when it is revealed. One pick counts in every league, and in this home-or-away league a Draw pick counts as Away.'
        : 'A pick’s side shows only after the deadline, when it is revealed. One pick counts in every league.',
    picks: matches.map((match) => {
      const pick = byMatch.get(match.id);
      return {
        match: `${match.home.name} v ${match.away.name}`,
        kickoff: match.kickoffAt.toISOString(),
        picked: pick !== undefined,
        // As it counts in this pool.
        side:
          pool.pickStyle === 'home_away' && pick?.side === 'draw' ? 'away' : (pick?.side ?? null),
      };
    }),
  };
};

/** Every player's picks in a round, like the app's Everyone's picks grid: only once revealed. */
export const everyonesPicks = async (context: ActionContext, poolId: string, round?: number) => {
  const pool = await myPool(context, poolId);
  const chosen = await pickRound(context, pool, round);
  const table = (await listPoolStandings(context.db, poolId)).filter(
    (row) => row.roundId === chosen.id,
  );
  // The reveal job writes the round's table once every pick in it is open.
  if (table.length === 0) {
    return {
      pool: pool.poolName,
      round: chosen.label,
      revealed: false,
      note: 'Picks for this round are still sealed. They show after the deadline, once revealed.',
      matches: [],
    };
  }
  const [matches, picks] = await Promise.all([
    listRoundMatches(context.db, chosen.id),
    listRoundPicks(context.db, poolId, chosen.id),
  ]);
  const players = new Map(
    table.map((row) => [
      row.membershipId,
      { name: row.name ?? row.placeholderName ?? 'Player', you: row.userId === context.userId },
    ]),
  );
  return {
    pool: pool.poolName,
    round: chosen.label,
    revealed: true,
    matches: matches.map((match) => ({
      match: `${match.home.name} v ${match.away.name}`,
      picks: picks
        .filter((pick) => pick.matchId === match.id && players.has(pick.membershipId))
        .map((pick) => ({ ...players.get(pick.membershipId), side: pick.side })),
    })),
  };
};

export const standings = async (context: ActionContext, poolId: string, round?: number) => {
  const pool = await myPool(context, poolId);
  const rows = await listPoolStandings(context.db, poolId);
  const scored = [...new Set(rows.map((row) => row.roundNumber))];
  const after = round ?? Math.max(...scored);
  if (scored.length === 0) return { pool: pool.poolName, afterRound: null, table: [] };
  if (!scored.includes(after)) {
    throw new ActionError(`${pool.roundLabel} ${String(after)} has no standings yet.`);
  }
  return {
    pool: pool.poolName,
    afterRound: `${pool.roundLabel} ${String(after)}`,
    table: rows
      .filter((row) => row.roundNumber === after)
      .map((row) => ({
        rank: row.rank,
        name: row.name ?? row.placeholderName ?? 'Player',
        you: row.userId === context.userId,
        points: row.totalPoints,
        roundPoints: row.roundPoints,
        correct: row.correct,
        wrong: row.wrong,
        missed: row.missed,
      })),
  };
};

export const poolRules = async (context: ActionContext, poolId: string) => {
  const pool = await myPool(context, poolId);
  const settings = await findPoolSettings(context.db, poolId);
  if (!settings) throw new ActionError('That league no longer exists.');
  const label = settings.roundLabel;
  return {
    pool: settings.name,
    competition: `${settings.competitionName} ${settings.seasonName}`,
    picks:
      settings.pickStyle === 'home_draw_away'
        ? 'Home, Draw or Away'
        : 'Home or Away; a draw counts for away',
    pointsPerCorrectPick: settings.pointsPerCorrectPick,
    pointsForMissedPick: settings.missedPickPoints,
    deadline: `The first kickoff of each ${label.toLowerCase()}`,
    postponedMatches: 'Count when played; picks stay locked',
    seasonStart:
      settings.startsFrom === null
        ? 'Whole season'
        : `From ${label} ${String(settings.startsFrom)}`,
    rulesLocked: settings.rulesLocked,
    prizeNote: settings.prizeNote,
    yourRole: pool.role,
  };
};
