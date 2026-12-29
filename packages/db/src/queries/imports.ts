import { winningSide } from '@kickoff/core';
import { and, asc, eq, gte, inArray, sql, sum } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { rounds } from '../schema/competitions.ts';
import { aiSpend, importReadings } from '../schema/imports.ts';
import { matches, results } from '../schema/matches.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { teams } from '../schema/teams.ts';
import { users } from '../schema/users.ts';
import { countedPoints, isFirstRoundLocked } from './manage-members.ts';

import type { Database } from '../database.ts';
import type { Side } from '@kickoff/core';

/** Monthly limits on AI spend, in millionths of a cent. */
export interface SpendCaps {
  readonly perPool: number;
  readonly total: number;
}

export interface ReserveSpendInput {
  readonly poolId: string;
  readonly purpose: string;
  /** The most the call could cost: held until `settleAiSpend` says what it did cost. */
  readonly upTo: number;
  readonly caps: SpendCaps;
  readonly now: Date;
}

export type ReserveSpendResult =
  | { readonly status: 'reserved'; readonly id: string }
  | { readonly status: 'over-cap'; readonly cap: 'pool' | 'total' };

export interface MonthlySpend {
  readonly pool: number;
  readonly total: number;
}

/** Caps are per calendar month, in UTC. */
const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** What this pool, and everyone, has spent on AI calls this month, in millionths of a cent. */
export const monthlyAiSpend = async (
  db: Database,
  poolId: string,
  now: Date,
): Promise<MonthlySpend> => {
  const [row] = await db
    .select({
      pool: sum(sql`case when ${aiSpend.poolId} = ${poolId} then ${aiSpend.cost} else 0 end`),
      total: sum(aiSpend.cost),
    })
    .from(aiSpend)
    .where(gte(aiSpend.createdAt, monthStart(now)));
  return { pool: Number(row?.pool ?? 0), total: Number(row?.total ?? 0) };
};

/**
 * Books the most a call could cost against this month's caps, or refuses. A transaction-scoped
 * advisory lock makes check-then-insert one step, so two uploads at once can't both squeeze
 * under the cap.
 */
export const reserveAiSpend = async (
  db: Database,
  { poolId, purpose, upTo, caps, now }: ReserveSpendInput,
): Promise<ReserveSpendResult> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('ai_spend'))`);
    const spent = await monthlyAiSpend(tx, poolId, now);
    if (spent.total + upTo > caps.total) return { status: 'over-cap', cap: 'total' } as const;
    if (spent.pool + upTo > caps.perPool) return { status: 'over-cap', cap: 'pool' } as const;
    const [row] = await tx
      .insert(aiSpend)
      .values({ poolId, purpose, cost: upTo, createdAt: now })
      .returning({ id: aiSpend.id });
    if (!row) throw new Error('The spend row was not written.');
    return { status: 'reserved', id: row.id } as const;
  });

/** Lowers a reservation to what the call really cost. A failed call keeps its reservation. */
export const settleAiSpend = async (db: Database, id: string, cost: number): Promise<void> => {
  await db
    .update(aiSpend)
    .set({ cost: sql`least(${aiSpend.cost}, ${cost})` })
    .where(eq(aiSpend.id, id));
};

export interface ImportReading {
  readonly id: string;
  /** As saved: check it against the screenshot schema before use. */
  readonly reading: unknown;
  readonly model: string;
  /** A hash of the uploaded file; a CSV file's start with `csv:`. */
  readonly fingerprint: string;
  readonly createdAt: Date;
}

/** A pool's draft readings, oldest first (the order they were uploaded). */
export const listImportReadings = async (
  db: Database,
  poolId: string,
): Promise<readonly ImportReading[]> =>
  db
    .select({
      id: importReadings.id,
      reading: importReadings.reading,
      model: importReadings.model,
      fingerprint: importReadings.fingerprint,
      createdAt: importReadings.createdAt,
    })
    .from(importReadings)
    .where(eq(importReadings.poolId, poolId))
    .orderBy(asc(importReadings.createdAt), asc(importReadings.id));

/** One draft reading of this pool, or null (another pool's id finds nothing). */
export const findImportReading = async (
  db: Database,
  poolId: string,
  id: string,
): Promise<ImportReading | null> => {
  const [row] = await db
    .select({
      id: importReadings.id,
      reading: importReadings.reading,
      model: importReadings.model,
      fingerprint: importReadings.fingerprint,
      createdAt: importReadings.createdAt,
    })
    .from(importReadings)
    .where(and(eq(importReadings.poolId, poolId), eq(importReadings.id, id)));
  return row ?? null;
};

/** The id of this pool's reading of the same image, if it was read before. */
export const findReadingByFingerprint = async (
  db: Database,
  poolId: string,
  fingerprint: string,
): Promise<string | null> => {
  const [row] = await db
    .select({ id: importReadings.id })
    .from(importReadings)
    .where(and(eq(importReadings.poolId, poolId), eq(importReadings.fingerprint, fingerprint)));
  return row?.id ?? null;
};

export interface SaveReadingInput {
  readonly poolId: string;
  readonly uploadedBy: string;
  readonly fingerprint: string;
  readonly reading: unknown;
  readonly model: string;
}

/** Saves a reading and returns its id; the same image read twice at once keeps the first. */
export const saveImportReading = async (db: Database, input: SaveReadingInput): Promise<string> => {
  const [row] = await db
    .insert(importReadings)
    .values(input)
    .onConflictDoNothing({ target: [importReadings.poolId, importReadings.fingerprint] })
    .returning({ id: importReadings.id });
  if (row) return row.id;
  const existing = await findReadingByFingerprint(db, input.poolId, input.fingerprint);
  if (!existing) throw new Error('The reading was neither saved nor found.');
  return existing;
};

/** Deletes one draft reading of this pool. Its spend stays counted. */
export const deleteImportReading = async (
  db: Database,
  poolId: string,
  id: string,
): Promise<boolean> => {
  const deleted = await db
    .delete(importReadings)
    .where(and(eq(importReadings.poolId, poolId), eq(importReadings.id, id)))
    .returning({ id: importReadings.id });
  return deleted.length > 0;
};

/**
 * What an import can still change. `starting`: everyone's starting points, until the league's
 * first counted round locks. `totals`: after that, in a home/away league, whose players may still
 * pick outside the app: everyone's total, from a table (#671). `locked`: nothing.
 */
export type ImportMode = 'starting' | 'totals' | 'locked';

export const findImportMode = async (db: Database, poolId: string): Promise<ImportMode> => {
  if (!(await isFirstRoundLocked(db, poolId))) return 'starting';
  const [rules] = await db
    .select({ pickStyle: poolRules.pickStyle })
    .from(poolRules)
    .where(eq(poolRules.poolId, poolId));
  return rules?.pickStyle === 'home_away' ? 'totals' : 'locked';
};

export interface ImportContext {
  readonly teams: readonly {
    readonly id: string;
    readonly name: string;
    readonly shortName: string;
    readonly code: string;
  }[];
  readonly matches: readonly {
    readonly id: string;
    readonly roundNumber: number;
    readonly homeTeamId: string;
    readonly awayTeamId: string;
    /**
     * The pick that scores under the pool's pick style (a draw is an away win in a home-or-away
     * pool), from our results. Null until the match is finished, and for a cancelled match.
     */
    readonly winner: Side | null;
  }[];
  /** Active members, people and placeholders, by the name the pool sees. */
  readonly players: readonly { readonly membershipId: string; readonly name: string }[];
  /** The pool's first counted round. Picks before it become starting points. */
  readonly firstRound: number;
  readonly scoring: {
    readonly pointsPerCorrectPick: number;
    readonly missedPickPoints: number;
  };
  readonly mode: ImportMode;
}

/** The pool's first counting round number, season and scoring rules. */
const poolSeason = async (db: Database, poolId: string) => {
  const [pool] = await db
    .select({
      seasonId: pools.seasonId,
      first:
        sql<number>`coalesce((select ${rounds.number} from ${rounds} where ${rounds.id} = ${poolRules.startsFromRoundId}), 1)`.mapWith(
          Number,
        ),
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
    })
    .from(pools)
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(eq(pools.id, poolId));
  return pool ?? null;
};

/**
 * Everything an import is matched against (#444): the season's fixtures with our results, the
 * pool's players and its scoring rules.
 */
export const loadImportContext = async (
  db: Database,
  poolId: string,
): Promise<ImportContext | null> => {
  const pool = await poolSeason(db, poolId);
  if (!pool) return null;
  const homeTeams = alias(teams, 'home_team');
  const awayTeams = alias(teams, 'away_team');

  const [matchRows, playerRows, mode] = await Promise.all([
    db
      .select({
        id: matches.id,
        roundNumber: rounds.number,
        homeTeamId: matches.homeTeamId,
        awayTeamId: matches.awayTeamId,
        status: matches.status,
        homeScore: results.homeScore,
        awayScore: results.awayScore,
        home: {
          id: homeTeams.id,
          name: homeTeams.name,
          shortName: homeTeams.shortName,
          code: homeTeams.code,
        },
        away: {
          id: awayTeams.id,
          name: awayTeams.name,
          shortName: awayTeams.shortName,
          code: awayTeams.code,
        },
      })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .innerJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
      .innerJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
      .leftJoin(results, eq(results.matchId, matches.id))
      .where(eq(rounds.seasonId, pool.seasonId)),
    db
      .select({
        membershipId: memberships.id,
        name: sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`,
      })
      .from(memberships)
      .leftJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active'))),
    findImportMode(db, poolId),
  ]);

  const teamRows = new Map(
    matchRows.flatMap(
      (row) =>
        [
          [row.home.id, row.home],
          [row.away.id, row.away],
        ] as const,
    ),
  );
  return {
    teams: [...teamRows.values()],
    matches: matchRows.map(({ id, roundNumber, homeTeamId, awayTeamId, ...row }) => ({
      id,
      roundNumber,
      homeTeamId,
      awayTeamId,
      winner:
        row.status === 'finished' && row.homeScore !== null && row.awayScore !== null
          ? winningSide(pool.pickStyle, { home: row.homeScore, away: row.awayScore })
          : null,
    })),
    players: playerRows,
    firstRound: pool.first,
    scoring: {
      pointsPerCorrectPick: pool.pointsPerCorrectPick,
      missedPickPoints: pool.missedPickPoints,
    },
    mode,
  };
};

/** Who gets points from an import: a pool member, or a new placeholder by name. */
export type ImportPlayer = { readonly membershipId: string } | { readonly newName: string };

export interface SaveImportInput {
  readonly poolId: string;
  readonly players: readonly { readonly player: ImportPlayer; readonly points: number }[];
  readonly now: Date;
}

export type SaveImportResult =
  | {
      readonly status: 'saved';
      /** Members whose starting points were set, placeholders added included. */
      readonly players: number;
      readonly playersAdded: number;
      /** The points were totals, not starting points: the first counted round had locked. */
      readonly totals: boolean;
    }
  /** A member's total is less than the app counted from their picks. Nothing was saved. */
  | { readonly status: 'too-low'; readonly membershipId: string; readonly counted: number }
  /** The first counted round has locked, so starting points can't change any more. */
  | { readonly status: 'locked' };

/** Placeholder names fit the memberships check (1-30 characters). */
const MAX_PLACEHOLDER = 30;

/**
 * Saves an import in one transaction (#444): starting points for members of this pool, and new
 * placeholders with their starting points. Checked again here, whatever the caller sent: only
 * active members of this pool, whole points of 0 or more, and nothing once the first counted
 * round has locked. In a home/away league that has started, the points are totals instead (#671):
 * what the app counted from a member's picks is taken off first, so it isn't added twice. If a
 * member is sent twice, the last one counts. The pool's draft readings
 * are deleted at the end: they've done their job. Database triggers mark the pool for scoring.
 */
export const saveImport = async (
  db: Database,
  { poolId, players: planned, now }: SaveImportInput,
): Promise<SaveImportResult> =>
  db.transaction(async (tx) => {
    const mode = await findImportMode(tx, poolId);
    if (mode === 'locked') return { status: 'locked' } as const;
    const valid = planned.filter(({ points }) => Number.isInteger(points) && points >= 0);

    const memberIds = [
      ...new Set(
        valid.flatMap(({ player }) => ('membershipId' in player ? [player.membershipId] : [])),
      ),
    ];
    const allowedMembers = new Set(
      memberIds.length === 0
        ? []
        : (
            await tx
              .select({ id: memberships.id })
              .from(memberships)
              .where(
                and(
                  inArray(memberships.id, memberIds),
                  eq(memberships.poolId, poolId),
                  eq(memberships.status, 'active'),
                ),
              )
              .for('update')
          ).map((row) => row.id),
    );
    const pointsFor = new Map<string, number>();
    for (const { player, points } of valid) {
      if ('membershipId' in player && allowedMembers.has(player.membershipId)) {
        pointsFor.set(player.membershipId, points);
      }
    }
    const counted =
      mode === 'totals'
        ? await countedPoints(tx, poolId, [...pointsFor.keys()])
        : new Map<string, number>();
    for (const [membershipId, points] of pointsFor) {
      const fromPicks = counted.get(membershipId) ?? 0;
      if (points < fromPicks) {
        return { status: 'too-low', membershipId, counted: fromPicks } as const;
      }
    }
    for (const [membershipId, points] of pointsFor) {
      await tx
        .update(memberships)
        .set({
          startingPoints: points - (counted.get(membershipId) ?? 0),
          updatedAt: now,
        })
        .where(eq(memberships.id, membershipId));
    }

    const newRows = valid.flatMap(({ player, points }) => {
      if (!('newName' in player)) return [];
      const placeholderName = player.newName.trim().slice(0, MAX_PLACEHOLDER);
      return placeholderName === '' ? [] : [{ placeholderName, startingPoints: points }];
    });
    const added =
      newRows.length === 0
        ? []
        : await tx
            .insert(memberships)
            .values(
              newRows.map((row) => ({
                poolId,
                ...row,
                role: 'player' as const,
                status: 'active' as const,
                joinedAt: now,
              })),
            )
            .returning({ id: memberships.id });

    await tx.delete(importReadings).where(eq(importReadings.poolId, poolId));
    return {
      status: 'saved',
      players: pointsFor.size + added.length,
      playersAdded: added.length,
      totals: mode === 'totals',
    } as const;
  });
