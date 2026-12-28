import { roundWindow } from '@kickoff/core';
import { and, asc, countDistinct, desc, eq, gte, gt, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { isCompetitionName } from './competition-leagues.ts';
import { newInviteCode } from './invite-code.ts';
import { findCurrentRound } from './my-picks.ts';
import { listSeasonRounds } from './results.ts';

import type { Database } from '../database.ts';

/**
 * Competitions a pool can be created for: each one's latest season that hasn't ended and has
 * fixtures loaded, with how many teams and matches it has.
 */
export const listOpenSeasons = async (db: Database, today: string) => {
  const rows = await db
    .select({
      seasonId: seasons.id,
      seasonName: seasons.name,
      startsOn: seasons.startsOn,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      roundLabel: competitions.roundLabel,
      matchCount: countDistinct(matches.id),
      teamCount: sql<number>`(
        select count(distinct team)::int from (
          select ${matches.homeTeamId} as team from ${matches}
            join ${rounds} as r on r.id = ${matches.roundId} where r.season_id = ${seasons.id}
          union
          select ${matches.awayTeamId} from ${matches}
            join ${rounds} as r on r.id = ${matches.roundId} where r.season_id = ${seasons.id}
        ) as teams
      )`,
    })
    .from(seasons)
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .innerJoin(rounds, eq(rounds.seasonId, seasons.id))
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(gte(seasons.endsOn, today))
    .groupBy(seasons.id, competitions.id)
    .orderBy(asc(competitions.name), desc(seasons.startsOn));

  // Only the latest open season of each competition.
  const seen = new Set<string>();
  return rows
    .filter((row) => {
      if (seen.has(row.competitionName)) return false;
      seen.add(row.competitionName);
      return true;
    })
    .map(({ startsOn: _startsOn, ...row }) => row);
};

export type OpenSeason = Awaited<ReturnType<typeof listOpenSeasons>>[number];

/** A round a new league can start from: its picks are still open. */
export interface StartRound {
  readonly number: number;
  readonly deadline: Date;
  /**
   * Whether a league that starts here can still be given starting points (#443): no round it
   * counts has locked. A match moved forward can lock a later round before this one.
   */
  readonly takesPoints: boolean;
}

/** The rounds a new league can start from, in order, and whether the season has started. */
export const listStartRounds = async (
  db: Database,
  seasonId: string,
  now: Date,
): Promise<{ readonly seasonStarted: boolean; readonly rounds: readonly StartRound[] }> => {
  const seasonRounds = (await listSeasonRounds(db, seasonId)).map((round) => ({
    number: round.number,
    window: roundWindow(round.matches, now, round),
  }));
  const lastLocked = Math.max(
    0,
    ...seasonRounds.filter(({ window }) => window.state === 'locked').map(({ number }) => number),
  );
  return {
    seasonStarted: lastLocked > 0,
    rounds: seasonRounds.flatMap(({ number, window }) =>
      window.state === 'open'
        ? [{ number, deadline: window.deadline, takesPoints: number > lastLocked }]
        : [],
    ),
  };
};

export interface CreatePoolInput {
  readonly seasonId: string;
  readonly name: string;
  readonly description?: string;
  readonly prizeNote?: string;
  /**
   * `season`: every round counts. `next`: from the first round still open for picks. A number:
   * from that round, which must still be open.
   */
  readonly startFrom: 'season' | 'next' | number;
  /** Who can join (#527). Left out, the league is private. */
  readonly visibility?: 'private' | 'public';
  readonly adminId: string;
  readonly now: Date;
}

export type CreatePoolResult =
  | { readonly status: 'created'; readonly poolId: string }
  /** The season ended or has no round left to pick. */
  | { readonly status: 'season-closed' }
  /** The round to start from isn't open for picks. */
  | { readonly status: 'round-locked' }
  /** The name is a competition's name or short name, like EPL (#450). */
  | { readonly status: 'name-taken' };

/**
 * Creates a pool with its rules and the creator as its admin and first player, in one
 * transaction. Missed picks score 0. A competition's name or short name can't be used (#450).
 */
export const createPool = (db: Database, input: CreatePoolInput): Promise<CreatePoolResult> =>
  db.transaction(async (tx) => {
    if (await isCompetitionName(tx, input.name)) return { status: 'name-taken' };
    const today = input.now.toISOString().slice(0, 10);
    const [season] = await tx
      .select({ id: seasons.id })
      .from(seasons)
      .where(and(eq(seasons.id, input.seasonId), gte(seasons.endsOn, today)));
    if (!season) return { status: 'season-closed' };

    let startsFromRoundId: string | null = null;
    if (input.startFrom === 'next') {
      const current = await findCurrentRound(tx, season.id, input.now);
      if (current?.window.state === 'open') {
        startsFromRoundId = current.id;
      } else {
        // Between rounds: the next one by number.
        const [next] = await tx
          .select({ id: rounds.id })
          .from(rounds)
          .where(and(eq(rounds.seasonId, season.id), gt(rounds.number, current?.number ?? 0)))
          .orderBy(asc(rounds.number))
          .limit(1);
        if (!next) return { status: 'season-closed' };
        startsFromRoundId = next.id;
      }
    }

    if (typeof input.startFrom === 'number') {
      const { rounds: open } = await listStartRounds(tx, season.id, input.now);
      if (!open.some((round) => round.number === input.startFrom)) {
        return { status: 'round-locked' };
      }
      const [start] = await tx
        .select({ id: rounds.id })
        .from(rounds)
        .where(and(eq(rounds.seasonId, season.id), eq(rounds.number, input.startFrom)));
      if (!start) return { status: 'round-locked' };
      startsFromRoundId = start.id;
    }

    const [pool] = await tx
      .insert(pools)
      .values({
        seasonId: season.id,
        name: input.name,
        description: input.description,
        prizeNote: input.prizeNote,
        visibility: input.visibility ?? 'private',
        inviteCode: newInviteCode(),
        createdBy: input.adminId,
        createdAt: input.now,
      })
      .returning({ id: pools.id });
    if (!pool) throw new Error('The league was not created.');

    await tx.insert(poolRules).values({
      poolId: pool.id,
      pickStyle: 'score',
      startsFromRoundId,
    });
    await tx.insert(memberships).values({
      poolId: pool.id,
      userId: input.adminId,
      role: 'admin',
      status: 'active',
      joinedAt: input.now,
    });
    return { status: 'created', poolId: pool.id };
  });
