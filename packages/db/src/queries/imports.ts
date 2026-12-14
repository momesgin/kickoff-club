import { and, asc, eq, gte, inArray, isNotNull, sql, sum } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { rounds } from '../schema/competitions.ts';
import { aiSpend, importReadings } from '../schema/imports.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { teams } from '../schema/teams.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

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
    /** Who won, once the match is finished; null before then. */
    readonly outcome: 'home' | 'draw' | 'away' | null;
  }[];
  /** The first round that counts for the pool: tables count from here. */
  readonly firstRound: number;
  /** Active members, people and placeholders, by the name the pool sees. */
  readonly players: readonly { readonly membershipId: string; readonly name: string }[];
  /** Round numbers that may take imported picks: locked, and counting for this pool. */
  readonly importable: readonly number[];
}

/** The pool's first counting round number and season. */
const poolSeason = async (db: Database, poolId: string) => {
  const [pool] = await db
    .select({
      seasonId: pools.seasonId,
      first:
        sql<number>`coalesce((select ${rounds.number} from ${rounds} where ${rounds.id} = ${poolRules.startsFromRoundId}), 1)`.mapWith(
          Number,
        ),
    })
    .from(pools)
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(eq(pools.id, poolId));
  return pool ?? null;
};

/** Everything a history import is matched against: the season's fixtures and the pool's players. */
export const loadImportContext = async (
  db: Database,
  poolId: string,
): Promise<ImportContext | null> => {
  const pool = await poolSeason(db, poolId);
  if (!pool) return null;
  const homeTeams = alias(teams, 'home_team');
  const awayTeams = alias(teams, 'away_team');

  const [matchRows, roundRows, playerRows] = await Promise.all([
    db
      .select({
        id: matches.id,
        roundNumber: rounds.number,
        homeTeamId: matches.homeTeamId,
        awayTeamId: matches.awayTeamId,
        status: matches.status,
        outcome: results.outcome,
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
      .select({ number: rounds.number })
      .from(rounds)
      .where(
        and(
          eq(rounds.seasonId, pool.seasonId),
          isNotNull(rounds.lockedAt),
          gte(rounds.number, pool.first),
        ),
      )
      .orderBy(asc(rounds.number)),
    db
      .select({
        membershipId: memberships.id,
        name: sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`,
      })
      .from(memberships)
      .leftJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active'))),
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
    matches: matchRows.map(({ id, roundNumber, homeTeamId, awayTeamId, status, outcome }) => ({
      id,
      roundNumber,
      homeTeamId,
      awayTeamId,
      // The score is live until the match is finished, so only a finished match has a winner.
      outcome: status === 'finished' ? outcome : null,
    })),
    firstRound: pool.first,
    players: playerRows,
    importable: roundRows.map((row) => row.number),
  };
};

/** Who an imported pick belongs to: a pool member, or a new imported player by name. */
export type ImportPlayer = { readonly membershipId: string } | { readonly newName: string };

export interface SaveImportInput {
  readonly poolId: string;
  readonly picks: readonly {
    readonly player: ImportPlayer;
    readonly matchId: string;
    readonly side: 'home' | 'draw' | 'away';
  }[];
  readonly now: Date;
}

export interface SaveImportResult {
  readonly saved: number;
  /** Picks left as they were: the player already had one for that match. */
  readonly kept: number;
  readonly playersAdded: number;
}

/** Placeholder names fit the memberships check (1-30 characters). */
const MAX_PLACEHOLDER = 30;

/**
 * Saves an import in one transaction: new imported players (placeholders), then their picks, in
 * the open and marked `import`. Everything is checked again here, whatever the caller sent: a
 * pick is only written for an active member of this pool, for a match of the pool's season
 * whose round is locked and counts for the pool, and never over a pick the player already has.
 * The pool's draft readings are deleted at the end: they've done their job.
 */
export const saveImport = async (
  db: Database,
  { poolId, picks: planned, now }: SaveImportInput,
): Promise<SaveImportResult> =>
  db.transaction(async (tx) => {
    const pool = await poolSeason(tx, poolId);
    if (!pool) return { saved: 0, kept: 0, playersAdded: 0 };

    const matchIds = [...new Set(planned.map((pick) => pick.matchId))];
    const allowedMatches = new Set(
      matchIds.length === 0
        ? []
        : (
            await tx
              .select({ id: matches.id })
              .from(matches)
              .innerJoin(rounds, eq(rounds.id, matches.roundId))
              .where(
                and(
                  inArray(matches.id, matchIds),
                  eq(rounds.seasonId, pool.seasonId),
                  isNotNull(rounds.lockedAt),
                  gte(rounds.number, pool.first),
                ),
              )
          ).map((row) => row.id),
    );
    const memberIds = [
      ...new Set(
        planned.flatMap((pick) =>
          'membershipId' in pick.player ? [pick.player.membershipId] : [],
        ),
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
          ).map((row) => row.id),
    );

    const wanted = planned.filter(
      (pick) =>
        allowedMatches.has(pick.matchId) &&
        ('membershipId' in pick.player ? allowedMembers.has(pick.player.membershipId) : true),
    );
    const newNames = [
      ...new Set(
        wanted.flatMap((pick) =>
          'newName' in pick.player ? [pick.player.newName.trim().slice(0, MAX_PLACEHOLDER)] : [],
        ),
      ),
    ].filter((name) => name !== '');
    const added =
      newNames.length === 0
        ? []
        : await tx
            .insert(memberships)
            .values(
              newNames.map((placeholderName) => ({
                poolId,
                placeholderName,
                role: 'player' as const,
                status: 'active' as const,
                joinedAt: now,
              })),
            )
            .returning({ id: memberships.id, name: memberships.placeholderName });
    const placeholderIds = new Map(added.map((row) => [row.name, row.id]));

    const rows = wanted.flatMap((pick) => {
      const membershipId =
        'membershipId' in pick.player
          ? pick.player.membershipId
          : placeholderIds.get(pick.player.newName.trim().slice(0, MAX_PLACEHOLDER));
      return membershipId
        ? [
            {
              membershipId,
              matchId: pick.matchId,
              side: pick.side,
              revealedAt: now,
              source: 'import' as const,
            },
          ]
        : [];
    });
    const saved =
      rows.length === 0
        ? []
        : await tx
            .insert(picks)
            .values(rows)
            .onConflictDoNothing({ target: [picks.membershipId, picks.matchId] })
            .returning({ id: picks.id });

    await tx.delete(importReadings).where(eq(importReadings.poolId, poolId));
    return { saved: saved.length, kept: rows.length - saved.length, playersAdded: added.length };
  });
