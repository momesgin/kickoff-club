import { and, asc, countDistinct, desc, eq, gte, gt, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { isCompetitionName } from './competition-leagues.ts';
import { newInviteCode } from './invite-code.ts';
import { findCurrentRound } from './my-picks.ts';

import type { Database } from '../database.ts';
import type { PickStyle } from '@kickoff/core';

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

export interface CreatePoolInput {
  readonly seasonId: string;
  readonly name: string;
  readonly description?: string;
  readonly prizeNote?: string;
  readonly pickStyle: PickStyle;
  readonly pointsPerCorrectPick: number;
  /** `season`: every round counts. `next`: from the first round still open for picks. */
  readonly startFrom: 'season' | 'next';
  readonly adminId: string;
  readonly now: Date;
}

export type CreatePoolResult =
  | { readonly status: 'created'; readonly poolId: string }
  /** The season ended or has no round left to pick. */
  | { readonly status: 'season-closed' }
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

    const [pool] = await tx
      .insert(pools)
      .values({
        seasonId: season.id,
        name: input.name,
        description: input.description,
        prizeNote: input.prizeNote,
        inviteCode: newInviteCode(),
        createdBy: input.adminId,
        createdAt: input.now,
      })
      .returning({ id: pools.id });
    if (!pool) throw new Error('The league was not created.');

    await tx.insert(poolRules).values({
      poolId: pool.id,
      pickStyle: input.pickStyle,
      pointsPerCorrectPick: input.pointsPerCorrectPick,
      missedPickPoints: 0,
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
