import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';

import { poolActivity } from '../schema/activity.ts';
import { memberships } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

const name = z.string().min(1).max(120);

/**
 * What each kind of admin action keeps (#44). Names are copied in at the time, so a line still
 * reads right after someone leaves. Checked again when read back, so an odd row is left out.
 */
export const activityDetailsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('reminder_sent'), players: z.int().min(1) }),
  z.object({ kind: z.literal('request_answered'), name, approved: z.boolean() }),
  z.object({ kind: z.literal('member_removed'), name }),
  z.object({ kind: z.literal('placeholder_deleted'), name }),
  z.object({ kind: z.literal('co_admin_changed'), name, coAdmin: z.boolean() }),
  z.object({ kind: z.literal('admin_handed_over'), name }),
  z.object({ kind: z.literal('placeholder_merged'), from: name, into: name }),
  z.object({ kind: z.literal('placeholder_renamed'), from: name, to: name }),
  z.object({ kind: z.literal('pool_renamed'), name }),
  z.object({ kind: z.literal('prize_note_changed'), note: z.string().max(200).nullable() }),
  z.object({ kind: z.literal('pool_logo_changed'), reset: z.boolean() }),
  z.object({ kind: z.literal('team_logos_changed') }),
  // Starting points set by an import (#444): for how many players, and how many were new.
  z.object({
    kind: z.literal('import_saved'),
    players: z.int().min(1),
    playersAdded: z.int().min(0),
    // The table gave totals: imported after the league's first round locked (#671).
    total: z.literal(true).optional(),
  }),
  z.object({
    kind: z.literal('starting_points_set'),
    name,
    from: z.int().min(0),
    to: z.int().min(0),
    // The numbers are totals: changed after the league's first round locked (#666).
    total: z.literal(true).optional(),
  }),
  z.object({ kind: z.literal('placeholder_added'), name, points: z.int().min(0) }),
]);

export type ActivityDetails = z.infer<typeof activityDetailsSchema>;

export interface RecordActivityInput {
  readonly poolId: string;
  readonly actorId: string;
  readonly details: ActivityDetails;
  readonly now: Date;
}

/** Adds a line to the pool's activity log. */
export const recordActivity = async (db: Database, input: RecordActivityInput): Promise<void> => {
  const { kind, ...details } = activityDetailsSchema.parse(input.details);
  await db.insert(poolActivity).values({
    poolId: input.poolId,
    actorId: input.actorId,
    kind,
    details,
    createdAt: input.now,
  });
};

export interface ActivityEntry {
  readonly id: string;
  /** Who did it, or null if their account is gone. */
  readonly actorName: string | null;
  readonly details: ActivityDetails;
  readonly at: Date;
}

/** The pool's activity log, newest first; only the `kinds` given, when there are some. */
export const listPoolActivity = async (
  db: Database,
  poolId: string,
  { limit = 100, kinds }: { limit?: number; kinds?: readonly ActivityDetails['kind'][] } = {},
): Promise<ActivityEntry[]> => {
  const rows = await db
    .select({
      id: poolActivity.id,
      actorName: users.name,
      kind: poolActivity.kind,
      details: poolActivity.details,
      at: poolActivity.createdAt,
    })
    .from(poolActivity)
    .leftJoin(users, eq(users.id, poolActivity.actorId))
    .where(
      and(
        eq(poolActivity.poolId, poolId),
        kinds === undefined ? undefined : inArray(poolActivity.kind, [...kinds]),
      ),
    )
    .orderBy(desc(poolActivity.createdAt), desc(poolActivity.id))
    .limit(limit);
  return rows.flatMap((row) => {
    const parsed = activityDetailsSchema.safeParse({
      ...(row.details as Record<string, unknown>),
      kind: row.kind,
    });
    return parsed.success
      ? [{ id: row.id, actorName: row.actorName, details: parsed.data, at: row.at }]
      : [];
  });
};

/** A member's name as the pool sees it: their account name, or an imported player's name. */
export const findMemberName = async (
  db: Database,
  poolId: string,
  membershipId: string,
): Promise<string | null> => {
  const [row] = await db
    .select({ name: sql<string | null>`coalesce(${users.name}, ${memberships.placeholderName})` })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.id, membershipId)));
  return row?.name ?? null;
};
