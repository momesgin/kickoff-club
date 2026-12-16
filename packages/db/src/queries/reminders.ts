import { roundWindow } from '@kickoff/core';
import { and, eq, gt, inArray, isNotNull, lte, ne, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { remindersSent } from '../schema/reminders.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * The longest reminder lead (a day before; a custom time is always less than a day before).
 * Rounds further out have nothing due yet.
 */
const LOOKAHEAD_MS = 24 * 60 * 60 * 1000;

export interface ReminderCandidate {
  readonly userId: string;
  readonly roundId: string;
  readonly email: string;
  readonly timeZone: string;
  readonly reminder: 'off' | 'day_before' | 'two_hours' | 'custom';
  /** With `custom`: "HH:MM" in the player's time zone. */
  readonly reminderTime: string | null;
  /** The player's leagues in this round's season, by name: their picks count in all of them. */
  readonly leagueNames: readonly string[];
  /** "Matchweek 15". */
  readonly roundTitle: string;
  readonly deadline: Date;
  /** Matches still to pick, and how many can be picked in all. */
  readonly missing: number;
  readonly total: number;
}

/**
 * Players who could get a deadline reminder now: in at least one pool whose round locks within a
 * day, with reminders on, at least one pickable match without a pick, and no reminder yet for that
 * round. One candidate per player and round, however many pools they are in, since one pick counts
 * in all of them (#448).
 * Whether it is due yet depends on each player's timing; the caller checks that with
 * `reminderDue`. Reads only whether a pick exists, never what it is.
 */
export const listReminderCandidates = async (
  db: Database,
  now: Date,
): Promise<ReminderCandidate[]> => {
  const soon = new Date(now.getTime() + LOOKAHEAD_MS);
  const nearRounds = await db
    .selectDistinct({ roundId: matches.roundId })
    .from(matches)
    .where(
      and(
        eq(matches.status, 'scheduled'),
        gt(matches.kickoffAt, now),
        lte(matches.kickoffAt, soon),
      ),
    );
  if (nearRounds.length === 0) return [];

  const roundMatches = await db
    .select({
      roundId: rounds.id,
      seasonId: rounds.seasonId,
      number: rounds.number,
      roundLabel: competitions.roundLabel,
      matchId: matches.id,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
    })
    .from(rounds)
    .innerJoin(seasons, eq(seasons.id, rounds.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(
      inArray(
        rounds.id,
        nearRounds.map((row) => row.roundId),
      ),
    );

  const candidates: ReminderCandidate[] = [];
  for (const roundId of new Set(roundMatches.map((row) => row.roundId))) {
    const rows = roundMatches.filter((row) => row.roundId === roundId);
    const [first] = rows;
    const window = roundWindow(rows, now);
    if (!first || window.state !== 'open') continue;
    if (window.deadline.getTime() - now.getTime() > LOOKAHEAD_MS) continue;
    // Postponed and cancelled matches can't be picked this round, so they don't count as missing.
    const pickable = rows.filter((row) => row.status === 'scheduled').map((row) => row.matchId);
    if (pickable.length === 0) continue;

    const picked = sql<number>`(
      select count(*)::int from ${picks}
      where ${picks.userId} = ${users.id}
        and ${inArray(picks.matchId, pickable)}
    )`;
    const alreadyReminded = sql`exists (
      select 1 from ${remindersSent}
      where ${remindersSent.userId} = ${users.id}
        and ${remindersSent.roundId} = ${roundId}
    )`;

    const players = await db
      .select({
        userId: users.id,
        email: users.email,
        timeZone: users.timeZone,
        reminder: users.reminder,
        reminderTime: users.reminderTime,
        leagueNames: sql<string[]>`array_agg(${pools.name} order by ${pools.name}, ${pools.id})`,
        picked,
      })
      .from(memberships)
      .innerJoin(pools, eq(pools.id, memberships.poolId))
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(
          eq(pools.seasonId, first.seasonId),
          eq(memberships.status, 'active'),
          isNotNull(memberships.userId),
          ne(users.reminder, 'off'),
          sql`not ${alreadyReminded}`,
        ),
      )
      .groupBy(users.id);

    for (const player of players) {
      if (player.picked >= pickable.length) continue;
      candidates.push({
        userId: player.userId,
        roundId,
        email: player.email,
        timeZone: player.timeZone,
        reminder: player.reminder,
        reminderTime: player.reminderTime,
        leagueNames: player.leagueNames,
        roundTitle: `${first.roundLabel} ${String(first.number)}`,
        deadline: window.deadline,
        missing: pickable.length - player.picked,
        total: pickable.length,
      });
    }
  }
  return candidates;
};

/**
 * Records that a reminder is going out. False when one already has (another run got there
 * first), so the caller sends nothing.
 */
export const claimReminder = async (
  db: Database,
  { userId, roundId, now }: { userId: string; roundId: string; now: Date },
): Promise<boolean> => {
  const claimed = await db
    .insert(remindersSent)
    .values({ userId, roundId, sentAt: now })
    .onConflictDoNothing()
    .returning({ userId: remindersSent.userId });
  return claimed.length > 0;
};

/** Gives a claim back after the email failed to send, so the next run tries again. */
export const releaseReminder = async (
  db: Database,
  { userId, roundId }: { userId: string; roundId: string },
): Promise<void> => {
  await db
    .delete(remindersSent)
    .where(and(eq(remindersSent.userId, userId), eq(remindersSent.roundId, roundId)));
};
