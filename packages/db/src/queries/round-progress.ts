import { and, asc, count, eq, inArray, isNotNull, sql } from 'drizzle-orm';

import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { manualRemindersSent } from '../schema/reminders.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/** Postponed and cancelled matches can't be picked this round, so they don't count. */
const listPickable = async (db: Database, roundId: string) =>
  (
    await db
      .select({ id: matches.id })
      .from(matches)
      .where(and(eq(matches.roundId, roundId), eq(matches.status, 'scheduled')))
  ).map((match) => match.id);

/** How many of these matches a member has picked: whether a pick exists, never what it is. */
const pickedCount = (pickable: readonly string[]) =>
  (pickable.length === 0
    ? sql<number>`0`
    : sql<number>`(
        select count(*)::int from ${picks}
        where ${picks.userId} = ${memberships.userId} and ${inArray(picks.matchId, [...pickable])}
      )`
  ).mapWith(Number);

const playerName = sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`;

/**
 * Who in a pool has picked how many of a round's matches, for Manage › Matchweek. Counts only:
 * it reads whether a pick exists, never what it is, so admins can chase players without seeing
 * anything sealed. A pick made in any pool counts (#445). Also says who has reminders off and who was reminded by hand this round.
 */
export const listRoundProgress = async (
  db: Database,
  { poolId, roundId }: { poolId: string; roundId: string },
) => {
  const pickable = await listPickable(db, roundId);
  const players = await db
    .select({
      membershipId: memberships.id,
      userId: memberships.userId,
      name: playerName,
      email: users.email,
      timeZone: users.timeZone,
      reminder: users.reminder,
      picked: pickedCount(pickable),
      remindedAt: manualRemindersSent.sentAt,
    })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .leftJoin(
      manualRemindersSent,
      and(
        eq(manualRemindersSent.membershipId, memberships.id),
        eq(manualRemindersSent.roundId, roundId),
      ),
    )
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${playerName})`), asc(memberships.id));

  return { total: pickable.length, players };
};

export type RoundProgress = Awaited<ReturnType<typeof listRoundProgress>>;

/** How far a league is with an open round, for every player in it (#594). */
export interface RoundTurnout {
  /** Matches that can be picked. */
  readonly total: number;
  /** Active players who can pick; imported ones can't, so they are left out. */
  readonly players: number;
  /** Players with every match picked. */
  readonly complete: number;
  /** The players still to pick, by name; null in a league too big to list them. */
  readonly stillToPick:
    | readonly { readonly membershipId: string; readonly name: string; readonly picked: number }[]
    | null;
  /** The players with every match picked, by membership id; null where `stillToPick` is. */
  readonly pickedAll: readonly string[] | null;
}

/**
 * Who is in for an open round, for a league's Picks tab (#594). Any player may see this, so it
 * reads less than `listRoundProgress`: no emails or reminder settings, and in a league with more
 * than `listUpTo` members only the counts leave the database. Like there, a pick is only counted,
 * never read.
 */
export const loadRoundTurnout = async (
  db: Database,
  { poolId, roundId, listUpTo }: { poolId: string; roundId: string; listUpTo: number },
): Promise<RoundTurnout> => {
  const pickable = await listPickable(db, roundId);
  const total = pickable.length;
  const progress = db
    .select({
      membershipId: memberships.id,
      userId: memberships.userId,
      name: playerName.as('player_name'),
      picked: pickedCount(pickable).as('picked'),
    })
    .from(memberships)
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
    .as('progress');

  const [counts] = await db
    .select({
      members: sql<number>`count(*)`.mapWith(Number),
      players: sql<number>`count(${progress.userId})`.mapWith(Number),
      complete:
        sql<number>`count(${progress.userId}) filter (where ${progress.picked} >= ${total})`.mapWith(
          Number,
        ),
    })
    .from(progress);
  const { members = 0, players = 0, complete = 0 } = counts ?? {};
  if (members > listUpTo) return { total, players, complete, stillToPick: null, pickedAll: null };

  const listed = await db
    .select({
      membershipId: progress.membershipId,
      name: progress.name,
      picked: progress.picked,
    })
    .from(progress)
    .where(isNotNull(progress.userId))
    .orderBy(asc(sql`lower(${progress.name})`), asc(progress.membershipId));
  return {
    total,
    players,
    complete,
    stillToPick: listed.filter((row) => row.picked < total),
    pickedAll: listed.filter((row) => row.picked >= total).map((row) => row.membershipId),
  };
};

/** Whether a player has picked every match of a round that can be picked. Counts, never reads. */
export const hasPickedRound = async (
  db: Database,
  { userId, roundId }: { userId: string; roundId: string },
): Promise<boolean> => {
  const pickable = await listPickable(db, roundId);
  if (pickable.length === 0) return false;
  const [row] = await db
    .select({ picked: count() })
    .from(picks)
    .where(and(eq(picks.userId, userId), inArray(picks.matchId, pickable)));
  return row?.picked === pickable.length;
};

/**
 * Records a hand-sent reminder before it goes out. False when the player already had one this
 * round (someone else pressed Remind first), so the caller sends nothing.
 */
export const claimManualReminder = async (
  db: Database,
  { membershipId, roundId, now }: { membershipId: string; roundId: string; now: Date },
): Promise<boolean> => {
  const claimed = await db
    .insert(manualRemindersSent)
    .values({ membershipId, roundId, sentAt: now })
    .onConflictDoNothing()
    .returning({ membershipId: manualRemindersSent.membershipId });
  return claimed.length > 0;
};

/** Gives a claim back after the email failed, so the admin can try again. */
export const releaseManualReminder = async (
  db: Database,
  { membershipId, roundId }: { membershipId: string; roundId: string },
): Promise<void> => {
  await db
    .delete(manualRemindersSent)
    .where(
      and(
        eq(manualRemindersSent.membershipId, membershipId),
        eq(manualRemindersSent.roundId, roundId),
      ),
    );
};
