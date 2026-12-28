import { roundWindow, type MatchStatus, type RoundRecord, type RoundWindow } from '@kickoff/core';
import {
  and,
  asc,
  count,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  min,
  or,
  sql,
} from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';

import type { Database } from '../database.ts';

/**
 * The pools a person plays in, with what the picks page needs to know about each (its scoring
 * rules too, for the rules sheet, #261). Also the
 * competition's slug and the version of the pool's uploaded logo (null for the competition's
 * default), for the logo next to the pool's name.
 */
export const listPlayerPools = async (db: Database, userId: string) => {
  const rows = await db
    .select({
      membershipId: memberships.id,
      role: memberships.role,
      poolId: pools.id,
      poolName: pools.name,
      poolKind: pools.kind,
      visibility: pools.visibility,
      prizeNote: pools.prizeNote,
      seasonId: pools.seasonId,
      roundLabel: competitions.roundLabel,
      competitionSlug: competitions.slug,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
      /** The number of the first round that counts, or null for the whole season. */
      startsFromRound: rounds.number,
      logoUpdatedAt: poolLogos.updatedAt,
    })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(rounds, eq(rounds.id, poolRules.startsFromRoundId))
    .leftJoin(poolLogos, eq(poolLogos.poolId, pools.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${pools.name})`), asc(pools.id));
  return rows.map(({ logoUpdatedAt, ...row }) => ({
    ...row,
    logoVersion: logoUpdatedAt === null ? null : String(logoUpdatedAt.getTime()),
  }));
};

export type PlayerPool = Awaited<ReturnType<typeof listPlayerPools>>[number];

/**
 * When a player first joined a league of a season, counting leagues they have left since. Null for
 * a player with no such date.
 */
export const findFirstJoined = async (
  db: Database,
  userId: string,
  seasonId: string,
): Promise<Date | null> => {
  const [row] = await db
    .select({ joinedAt: min(memberships.joinedAt) })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .where(and(eq(memberships.userId, userId), eq(pools.seasonId, seasonId)));
  return row?.joinedAt ?? null;
};

const heldTap = or(isNotNull(picks.sideCiphertext), isNotNull(picks.side));
const heldScore = or(isNotNull(picks.scoreCiphertext), isNotNull(picks.homeGoals));

/**
 * The round to pick now: the open round with the earliest deadline. Between rounds, when none is
 * open, the one that locked most recently, so the page shows the picks that are in. Null for a
 * season with no fixtures yet. `from` leaves out rounds with a lower number, for the first round
 * that counts in a league that starts later.
 */
export const findCurrentRound = async (
  db: Database,
  seasonId: string,
  now: Date,
  from = 1,
): Promise<{ id: string; number: number; window: RoundWindow } | null> => {
  const rows = await db
    .select({
      roundId: rounds.id,
      number: rounds.number,
      lockedAt: rounds.lockedAt,
      closesBy: rounds.closesBy,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
    })
    .from(rounds)
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(and(eq(rounds.seasonId, seasonId), gte(rounds.number, from)));

  const byRound = new Map<
    string,
    RoundRecord & { number: number; matches: { kickoffAt: Date; status: MatchStatus }[] }
  >();
  for (const row of rows) {
    const round = byRound.get(row.roundId) ?? {
      number: row.number,
      lockedAt: row.lockedAt,
      closesBy: row.closesBy,
      matches: [],
    };
    round.matches.push({ kickoffAt: row.kickoffAt, status: row.status });
    byRound.set(row.roundId, round);
  }

  interface Candidate {
    id: string;
    number: number;
    window: RoundWindow;
    deadline: number;
  }
  let open: Candidate | null = null as Candidate | null;
  let locked: Candidate | null = null as Candidate | null;
  for (const [id, round] of byRound) {
    const window = roundWindow(round.matches, now, round);
    if (window.state === 'empty') continue;
    const candidate: Candidate = {
      id,
      number: round.number,
      window,
      deadline: window.deadline.getTime(),
    };
    if (window.state === 'open') {
      if (open === null || candidate.deadline < open.deadline) open = candidate;
    } else if (locked === null || candidate.deadline > locked.deadline) {
      locked = candidate;
    }
  }
  const chosen = open ?? locked;
  return chosen === null ? null : { id: chosen.id, number: chosen.number, window: chosen.window };
};

/**
 * A player's picks for a round, as the server knows them: whether each part (the tap and the
 * score) is held, sealed or open, and its value only once it has been revealed after the
 * deadline. One pick counts in all the player's leagues (#445).
 */
export const listMyRoundPicks = async (db: Database, userId: string, roundId: string) => {
  const rows = await db
    .select({
      matchId: picks.matchId,
      side: picks.side,
      sideCiphertext: picks.sideCiphertext,
      homeGoals: picks.homeGoals,
      awayGoals: picks.awayGoals,
      scoreCiphertext: picks.scoreCiphertext,
      updatedAt: picks.updatedAt,
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(eq(picks.userId, userId), eq(matches.roundId, roundId)));
  return rows.map(({ side, sideCiphertext, homeGoals, awayGoals, scoreCiphertext, ...row }) => ({
    ...row,
    // The match_side enum has a draw, but the check on picks keeps it out of the tap.
    side: side === 'draw' ? null : side,
    hasTap: side !== null || sideCiphertext !== null,
    score: homeGoals === null || awayGoals === null ? null : { home: homeGoals, away: awayGoals },
    hasScore: homeGoals !== null || scoreCiphertext !== null,
  }));
};

export type MyRoundPick = Awaited<ReturnType<typeof listMyRoundPicks>>[number];

/**
 * How many matches a player has picked in each of several rounds, one membership and round per
 * league, in one query for Your leagues (#415). Counts the part each league reads: scores in a
 * score league, taps in a home/away league. Keyed by `membershipId:roundId`; a pair with no
 * picks is left out.
 */
export const countMyRoundPicks = async (
  db: Database,
  pairs: readonly { membershipId: string; roundId: string }[],
): Promise<ReadonlyMap<string, number>> => {
  if (pairs.length === 0) return new Map();
  const wanted = new Set(pairs.map(({ membershipId, roundId }) => `${membershipId}:${roundId}`));
  const rows = await db
    .select({ membershipId: memberships.id, roundId: matches.roundId, picked: count() })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .innerJoin(poolRules, eq(poolRules.poolId, memberships.poolId))
    .where(
      and(
        or(
          and(eq(poolRules.pickStyle, 'score'), heldScore),
          and(eq(poolRules.pickStyle, 'home_away'), heldTap),
        ),
        inArray(memberships.id, [...new Set(pairs.map((pair) => pair.membershipId))]),
        inArray(matches.roundId, [...new Set(pairs.map((pair) => pair.roundId))]),
      ),
    )
    .groupBy(memberships.id, matches.roundId);
  return new Map(
    rows
      .map(({ membershipId, roundId, picked }) => [`${membershipId}:${roundId}`, picked] as const)
      .filter(([key]) => wanted.has(key)),
  );
};

/** One sealed part of a pick, as the browser sends it. */
export interface SealedPartInput {
  readonly matchId: string;
  readonly part: 'tap' | 'score';
  readonly ciphertext: string;
  readonly drandRound: number;
}

export interface SealedPicksInput {
  readonly userId: string;
  readonly roundId: string;
  readonly picks: readonly SealedPartInput[];
  /** The round's deadline when the picks were checked, which every one of them is sealed to. */
  readonly deadline: Date;
  /** Server time of the request. Passed in so tests are deterministic. */
  readonly now: Date;
}

export type SavePicksResult =
  | {
      readonly status: 'saved';
      readonly saved: number;
      /** Matches that can still be picked that the player now holds a tap for, from any device. */
      readonly heldTapMatchIds: readonly string[];
      /** The same for scores. */
      readonly heldScoreMatchIds: readonly string[];
    }
  | { readonly status: 'locked' }
  | { readonly status: 'invalid'; readonly reason: string };

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The checks every change to a player's picks shares: the round is still open, the player has an
 * active membership in a league of its season, and every match named is in the round, scheduled
 * and not revealed. Returns the matches that can still be picked, or why the change is refused.
 *
 * The round and its matches are read with a share lock, so a kickoff or status change can't land
 * between the deadline check and the write. `lock` is stronger for a caller that goes on to update
 * the round, since two that both hold a share lock would wait for each other.
 */
const checkOpenRound = async (
  tx: Transaction,
  { userId, roundId, now }: { userId: string; roundId: string; now: Date },
  matchIds: readonly string[],
  lock: 'share' | 'no key update' = 'share',
): Promise<
  | {
      readonly status: 'open';
      readonly deadline: Date;
      readonly pickable: ReadonlySet<string>;
    }
  | SavePicksResult
> => {
  const [round] = await tx
    .select({
      lockedAt: rounds.lockedAt,
      closesBy: rounds.closesBy,
      seasonId: rounds.seasonId,
    })
    .from(rounds)
    .where(eq(rounds.id, roundId))
    .for(lock);
  const [membership] = round
    ? await tx
        .select({ id: memberships.id })
        .from(memberships)
        .innerJoin(pools, eq(pools.id, memberships.poolId))
        .where(
          and(
            eq(memberships.userId, userId),
            eq(memberships.status, 'active'),
            eq(pools.seasonId, round.seasonId),
          ),
        )
        .limit(1)
    : [];
  if (!round || !membership)
    return { status: 'invalid', reason: 'Not an active member of a league.' };

  const roundMatches = await tx
    .select({ id: matches.id, kickoffAt: matches.kickoffAt, status: matches.status })
    .from(matches)
    .where(eq(matches.roundId, roundId))
    .for('share');
  const window = roundWindow(roundMatches, now, round);
  if (window.state !== 'open') return { status: 'locked' };

  const pickable = new Set(roundMatches.filter((m) => m.status === 'scheduled').map((m) => m.id));
  if (matchIds.some((matchId) => !pickable.has(matchId))) {
    return { status: 'invalid', reason: 'A pick is for a match that can’t be picked.' };
  }

  const named = [...new Set(matchIds)];
  if (named.length > 0) {
    const revealed = await tx
      .select({ matchId: picks.matchId })
      .from(picks)
      .where(
        and(
          eq(picks.userId, userId),
          inArray(picks.matchId, named),
          or(isNotNull(picks.sideRevealedAt), isNotNull(picks.scoreRevealedAt)),
        ),
      );
    if (revealed.length > 0) return { status: 'locked' };
  }
  return { status: 'open', deadline: window.deadline, pickable };
};

/** The matches that can still be picked that the player holds a tap and a score for. */
const heldParts = async (tx: Transaction, userId: string, pickable: ReadonlySet<string>) => {
  const held =
    pickable.size === 0
      ? []
      : await tx
          .select({
            matchId: picks.matchId,
            tap: isNotNull(picks.sideCiphertext),
            score: isNotNull(picks.scoreCiphertext),
          })
          .from(picks)
          .where(and(eq(picks.userId, userId), inArray(picks.matchId, [...pickable])));
  return {
    heldTapMatchIds: held.filter((row) => row.tap).map((row) => row.matchId),
    heldScoreMatchIds: held.filter((row) => row.score).map((row) => row.matchId),
  };
};

/**
 * Stores a player's sealed taps and scores for a round, all or nothing. A tap and a score are
 * separate parts of one pick: saving one never touches the other. One pick counts in every
 * league the player is in (#445). Refuses them all once the round's deadline has passed, a match
 * that isn't in the round or isn't scheduled, and a player with no active membership in a league of
 * the round's season. Never overwrites a revealed part.
 *
 * Records the deadline the picks are sealed to as the latest the round can close (#641): from then
 * on anyone with the ciphertext can open them, so the round must not stay open past it.
 *
 * Says which matches that can still be picked the player now holds a tap and a score for, from
 * any device, so the page can show when every pick is saved.
 */
export const saveSealedPicks = async (
  db: Database,
  input: SealedPicksInput,
): Promise<SavePicksResult> =>
  db.transaction(async (tx) => {
    const keys = input.picks.map((p) => `${p.part}:${p.matchId}`);
    if (new Set(keys).size !== keys.length) {
      return { status: 'invalid', reason: 'A match was picked twice.' };
    }
    if (input.now >= input.deadline) return { status: 'locked' };
    const closesLater = and(
      eq(rounds.id, input.roundId),
      or(isNull(rounds.closesBy), gt(rounds.closesBy, input.deadline)),
    );
    // Read without a lock: `closes_by` only ever moves earlier, so a "no" stays true.
    const [later] =
      input.picks.length === 0
        ? []
        : await tx.select({ id: rounds.id }).from(rounds).where(closesLater);
    const check = await checkOpenRound(
      tx,
      input,
      input.picks.map((p) => p.matchId),
      later ? 'no key update' : 'share',
    );
    if (check.status !== 'open') return check;
    // The deadline moved earlier since the picks were sealed, so they would open too late.
    if (check.deadline < input.deadline) {
      return { status: 'invalid', reason: 'The deadline has moved.' };
    }
    if (later) await tx.update(rounds).set({ closesBy: input.deadline }).where(closesLater);

    const base = { userId: input.userId, createdAt: input.now, updatedAt: input.now };
    const taps = input.picks.filter((p) => p.part === 'tap');
    if (taps.length > 0) {
      await tx
        .insert(picks)
        .values(
          taps.map((p) => ({
            ...base,
            matchId: p.matchId,
            sideCiphertext: p.ciphertext,
            sideDrandRound: p.drandRound,
          })),
        )
        .onConflictDoUpdate({
          target: [picks.userId, picks.matchId],
          set: {
            sideCiphertext: sql`excluded.side_ciphertext`,
            sideDrandRound: sql`excluded.side_drand_round`,
            updatedAt: input.now,
          },
        });
    }
    const scores = input.picks.filter((p) => p.part === 'score');
    if (scores.length > 0) {
      await tx
        .insert(picks)
        .values(
          scores.map((p) => ({
            ...base,
            matchId: p.matchId,
            scoreCiphertext: p.ciphertext,
            scoreDrandRound: p.drandRound,
          })),
        )
        .onConflictDoUpdate({
          target: [picks.userId, picks.matchId],
          set: {
            scoreCiphertext: sql`excluded.score_ciphertext`,
            scoreDrandRound: sql`excluded.score_drand_round`,
            updatedAt: input.now,
          },
        });
    }

    return {
      status: 'saved',
      saved: input.picks.length,
      ...(await heldParts(tx, input.userId, check.pickable)),
    };
  });

export interface ClearPicksInput {
  readonly userId: string;
  readonly roundId: string;
  readonly matchIds: readonly string[];
  /** Server time of the request. Passed in so tests are deterministic. */
  readonly now: Date;
}

/**
 * Removes a player's picks for some matches of a round, both the tap and the score (#484), so
 * they no longer count in any league. The same checks as saving: refused once the deadline has
 * passed, for a match that can't be picked, for a revealed pick, and for a player with no active
 * membership. Only ever touches the player's own rows.
 */
export const clearSealedPicks = async (
  db: Database,
  input: ClearPicksInput,
): Promise<SavePicksResult> =>
  db.transaction(async (tx) => {
    const check = await checkOpenRound(tx, input, input.matchIds);
    if (check.status !== 'open') return check;
    const named = [...new Set(input.matchIds)];
    const removed =
      named.length === 0
        ? []
        : await tx
            .delete(picks)
            .where(and(eq(picks.userId, input.userId), inArray(picks.matchId, named)))
            .returning({ matchId: picks.matchId });
    return {
      status: 'saved',
      saved: removed.length,
      ...(await heldParts(tx, input.userId, check.pickable)),
    };
  });
