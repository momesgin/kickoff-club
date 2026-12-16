import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { manualRemindersSent } from '../schema/reminders.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * Who in a pool has picked how many of a round's matches, for Manage › Matchweek. Counts only:
 * it reads whether a pick exists, never what it is, so admins can chase players without seeing
 * anything sealed. A pick made in any pool counts (#445). Also says who has reminders off and who was reminded by hand this round.
 */
export const listRoundProgress = async (
  db: Database,
  { poolId, roundId }: { poolId: string; roundId: string },
) => {
  // Postponed and cancelled matches can't be picked this round, so they don't count.
  const pickable = (
    await db
      .select({ id: matches.id })
      .from(matches)
      .where(and(eq(matches.roundId, roundId), eq(matches.status, 'scheduled')))
  ).map((match) => match.id);

  const picked =
    pickable.length === 0
      ? sql<number>`0`
      : sql<number>`(
          select count(*)::int from ${picks}
          where ${picks.userId} = ${memberships.userId} and ${inArray(picks.matchId, pickable)}
        )`;
  const name = sql<string>`coalesce(${users.name}, ${memberships.placeholderName})`;

  const players = await db
    .select({
      membershipId: memberships.id,
      userId: memberships.userId,
      name,
      email: users.email,
      timeZone: users.timeZone,
      reminder: users.reminder,
      picked: picked.mapWith(Number),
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
    .orderBy(asc(sql`lower(${name})`), asc(memberships.id));

  return { total: pickable.length, players };
};

export type RoundProgress = Awaited<ReturnType<typeof listRoundProgress>>;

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
