import { and, asc, eq, gte, sql, sum } from 'drizzle-orm';

import { aiSpend, importReadings } from '../schema/imports.ts';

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
