import { scorePick } from '@kickoff/core';
import {
  findCurrentRound,
  findPoolSettings,
  findSeasonTableRow,
  listMyRoundPicks,
  listPlayerPools,
  listRoundBoardPage,
  listRoundMatches,
  listRoundPicks,
  listScoredRounds,
  listSeasonRounds,
  listSeasonTablePage,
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

/** Says that a round doesn't count, in a league that starts with a later one (#661). */
const startNote = (pool: PlayerPool, number: number): string | undefined =>
  pool.startsFromRound === null || number >= pool.startsFromRound
    ? undefined
    : `${pool.roundLabel} ${String(number)} doesn’t count in this league, which starts with ${pool.roundLabel} ${String(pool.startsFromRound)}.`;

/** The round asked for, or the one to pick now when no number is given. */
const pickRound = async (
  context: ActionContext,
  pool: PlayerPool,
  number: number | undefined,
): Promise<{ id: string; label: string; startNote: string | undefined }> => {
  if (number === undefined) {
    const current = await findCurrentRound(context.db, pool.seasonId, context.now());
    if (!current) throw new ActionError('This season has no fixtures yet.');
    return {
      id: current.id,
      label: `${pool.roundLabel} ${String(current.number)}`,
      startNote: startNote(pool, current.number),
    };
  }
  const round = (await listSeasonRounds(context.db, pool.seasonId)).find(
    (entry) => entry.number === number,
  );
  if (!round) throw new ActionError(`There is no ${pool.roundLabel} ${String(number)}.`);
  return {
    id: round.id,
    label: `${pool.roundLabel} ${String(number)}`,
    startNote: startNote(pool, number),
  };
};

export const myPools = async ({ db, userId }: ActionContext) =>
  (await listPlayerPools(db, userId)).map((pool) => ({
    poolId: pool.poolId,
    name: pool.poolName,
    role: pool.role,
    roundLabel: pool.roundLabel,
    ...(pool.startsFromRound !== null && {
      startsWith: `${pool.roundLabel} ${String(pool.startsFromRound)}`,
    }),
  }));

export const fixtures = async (context: ActionContext, poolId: string, round?: number) => {
  const pool = await myPool(context, poolId);
  const chosen = await pickRound(context, pool, round);
  const matches = await listRoundMatches(context.db, chosen.id);
  return {
    pool: pool.poolName,
    round: chosen.label,
    ...(chosen.startNote !== undefined && { note: chosen.startNote }),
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

/** A score league's rules: only the pick style counts, 3 / 1 / 0 (#466). */
const scoreRules = { pickStyle: 'score', pointsPerCorrectPick: 1, missedPickPoints: 0 } as const;

const scoreText = (score: { readonly home: number; readonly away: number }) =>
  `${String(score.home)}-${String(score.away)}`;

/**
 * The person's own picks in a round. A pick has two parts, the Home or Away tap and the score
 * (#467), and the league reads one of them. Before the deadline the parts are sealed, so only
 * whether each one was made shows.
 */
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
    note: `${chosen.startNote === undefined ? '' : `${chosen.startNote} `}${
      pool.pickStyle === 'home_away'
        ? 'This league reads only the Home or Away tap.'
        : 'This league reads only the score: 3 points for the exact score, 1 for the right result.'
    } Each part shows only after the deadline, when it is revealed. Before that, only whether it was made.`,
    picks: matches.map((match) => {
      const pick = byMatch.get(match.id);
      return {
        match: `${match.home.name} v ${match.away.name}`,
        kickoff: match.kickoffAt.toISOString(),
        tapPicked: pick?.hasTap === true,
        tap: pick?.side ?? null,
        scorePicked: pick?.hasScore === true,
        score: pick?.score ? scoreText(pick.score) : null,
      };
    }),
  };
};

/** Which page of a long list to read (#449): `limit` rows a page (default 50, at most 100). */
export interface Paging {
  readonly limit?: number;
  readonly page?: number;
}

/** The page size and page asked for, kept inside what there is. */
const readPage = (paging: Paging, total: number) => {
  const size = Math.min(Math.max(1, Math.floor(paging.limit ?? 50)), 100);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, Math.floor(paging.page ?? 1)), pages);
  return { size, page, pages, offset: (page - 1) * size };
};

const nameOf = (row: { name: string | null; placeholderName: string | null }) =>
  row.name ?? row.placeholderName ?? 'Player';

/**
 * Players' picks in a round, like the app's Everyone's picks grid: only once revealed. A page of
 * players at a time (#449), best in the round first, with how many players there are in all.
 */
export const everyonesPicks = async (
  context: ActionContext,
  poolId: string,
  round?: number,
  paging: Paging = {},
) => {
  const pool = await myPool(context, poolId);
  const chosen = await pickRound(context, pool, round);
  if (chosen.startNote !== undefined) {
    return {
      pool: pool.poolName,
      round: chosen.label,
      revealed: false,
      note: `${chosen.startNote} Its picks never show here.`,
      matches: [],
    };
  }
  // The reveal job writes the round's table once every pick in it is open.
  const scored = (await listScoredRounds(context.db, poolId)).find(
    (entry) => entry.roundId === chosen.id,
  );
  if (scored === undefined) {
    return {
      pool: pool.poolName,
      round: chosen.label,
      revealed: false,
      note: 'Picks for this round are still sealed. They show after the deadline, once revealed.',
      matches: [],
    };
  }
  const { size, page, pages, offset } = readPage(paging, scored.players);
  const board = await listRoundBoardPage(context.db, poolId, chosen.id, { limit: size, offset });
  const [matches, picks] = await Promise.all([
    listRoundMatches(context.db, chosen.id),
    listRoundPicks(
      context.db,
      poolId,
      chosen.id,
      board.map((row) => row.membershipId),
    ),
  ]);
  const readsTap = pool.pickStyle === 'home_away';
  const players = new Map(
    board.map((row) => [
      row.membershipId,
      { name: nameOf(row), you: row.membershipId === pool.membershipId },
    ]),
  );
  return {
    pool: pool.poolName,
    round: chosen.label,
    revealed: true,
    note: readsTap
      ? 'Each pick is the Home or Away tap.'
      : 'Each pick is a typed score, with its points once the match is over: 3 for the exact score, 1 for the right result, 0 otherwise.',
    totalPlayers: scored.players,
    page,
    pages,
    matches: matches.map((match) => ({
      match: `${match.home.name} v ${match.away.name}`,
      picks: picks
        .filter((pick) => pick.matchId === match.id && players.has(pick.membershipId))
        .map((pick) => {
          const player = players.get(pick.membershipId);
          if (readsTap || pick.score === null) return { ...player, side: pick.side };
          const final =
            match.result === null
              ? undefined
              : { home: match.result.homeScore, away: match.result.awayScore };
          return {
            ...player,
            score: scoreText(pick.score),
            ...(final && {
              points: scorePick(
                scoreRules,
                { status: match.status, score: final },
                { tap: null, score: pick.score },
              ).points,
            }),
          };
        }),
    })),
  };
};

/**
 * The league's table after a round, the latest scored round by default. A page of rows at a time
 * (#449), with how many players there are in all and your own place.
 */
export const standings = async (
  context: ActionContext,
  poolId: string,
  round?: number,
  paging: Paging = {},
) => {
  const pool = await myPool(context, poolId);
  const early = round === undefined ? undefined : startNote(pool, round);
  if (early !== undefined) throw new ActionError(early);
  const scored = await listScoredRounds(context.db, poolId);
  const latest = scored.at(-1);
  if (latest === undefined) {
    return {
      pool: pool.poolName,
      afterRound: null,
      ...(pool.startsFromRound !== null && {
        note: `This league starts with ${pool.roundLabel} ${String(pool.startsFromRound)}. Its table fills in after that.`,
      }),
      totalPlayers: 0,
      page: 1,
      pages: 1,
      table: [],
    };
  }
  const after = round ?? latest.roundNumber;
  const chosen = scored.find((entry) => entry.roundNumber === after);
  if (chosen === undefined) {
    throw new ActionError(`${pool.roundLabel} ${String(after)} has no standings yet.`);
  }
  const { size, page, pages, offset } = readPage(paging, chosen.players);
  const [rows, mine] = await Promise.all([
    listSeasonTablePage(context.db, poolId, chosen.roundId, { limit: size, offset }),
    findSeasonTableRow(context.db, poolId, chosen.roundId, pool.membershipId),
  ]);
  return {
    pool: pool.poolName,
    afterRound: `${pool.roundLabel} ${String(after)}`,
    totalPlayers: chosen.players,
    page,
    pages,
    yourPlace: mine === undefined ? null : { rank: mine.rank, points: mine.totalPoints },
    table: rows.map((row) => ({
      rank: row.rank,
      name: nameOf(row),
      you: row.membershipId === pool.membershipId,
      points: row.totalPoints,
      roundPoints: row.roundPoints,
      correct: row.correct,
      wrong: row.wrong,
      missed: row.missed,
      // A score league's Exact and Result columns, over the season so far (#469).
      ...(pool.pickStyle === 'score' && {
        exactScores: row.seasonExact,
        rightResults: row.seasonCorrect - row.seasonExact,
      }),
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
    ...(settings.pickStyle === 'score'
      ? {
          picks: 'The score of each match',
          pointsForExactScore: 3,
          pointsForRightResult: 1,
          pointsForMissedPick: 0,
        }
      : {
          picks: 'Home or Away; a draw counts for away',
          pointsPerCorrectPick: settings.pointsPerCorrectPick,
          pointsForMissedPick: settings.missedPickPoints,
        }),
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
