import { roundWindow } from '@kickoff/core';
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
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
 *
 * A match is missing when it lacks a part one of the player's leagues reads: the Home or Away tap
 * or the score (#467). Everyone is in EPL (#471), so a competition league counts only for players
 * who typed a score this season. A friend who only taps is reminded about the friends' league. A
 * league that starts with a later round doesn't count yet (#653).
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
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(
      and(
        eq(matches.status, 'scheduled'),
        or(
          and(gt(matches.kickoffAt, now), lte(matches.kickoffAt, soon)),
          // Saved picks can close a round well before its next kickoff (#641).
          and(gt(rounds.closesBy, now), lte(rounds.closesBy, soon)),
        ),
      ),
    );
  if (nearRounds.length === 0) return [];

  const roundMatches = await db
    .select({
      roundId: rounds.id,
      seasonId: rounds.seasonId,
      number: rounds.number,
      lockedAt: rounds.lockedAt,
      closesBy: rounds.closesBy,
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

  // The first round that counts in a league.
  const startRound = alias(rounds, 'start_round');
  const candidates: ReminderCandidate[] = [];
  for (const roundId of new Set(roundMatches.map((row) => row.roundId))) {
    const rows = roundMatches.filter((row) => row.roundId === roundId);
    const [first] = rows;
    if (!first) continue;
    const window = roundWindow(rows, now, first);
    if (window.state !== 'open') continue;
    if (window.deadline.getTime() - now.getTime() > LOOKAHEAD_MS) continue;
    // Postponed and cancelled matches can't be picked this round, so they don't count as missing.
    const pickable = rows.filter((row) => row.status === 'scheduled').map((row) => row.matchId);
    if (pickable.length === 0) continue;

    const alreadyReminded = sql`exists (
      select 1 from ${remindersSent}
      where ${remindersSent.userId} = ${users.id}
        and ${remindersSent.roundId} = ${roundId}
    )`;
    const typedScore = sql<boolean>`exists (
      select 1 from ${picks}
      join ${matches} on ${matches.id} = ${picks.matchId}
      join ${rounds} on ${rounds.id} = ${matches.roundId}
      where ${picks.userId} = ${users.id}
        and ${rounds.seasonId} = ${first.seasonId}
        and (${picks.scoreCiphertext} is not null or ${picks.homeGoals} is not null)
    )`;

    const leagues = await db
      .select({
        userId: users.id,
        email: users.email,
        timeZone: users.timeZone,
        reminder: users.reminder,
        reminderTime: users.reminderTime,
        poolId: pools.id,
        poolName: pools.name,
        kind: pools.kind,
        pickStyle: poolRules.pickStyle,
        typedScore,
      })
      .from(memberships)
      .innerJoin(pools, eq(pools.id, memberships.poolId))
      .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
      .innerJoin(users, eq(users.id, memberships.userId))
      .leftJoin(startRound, eq(startRound.id, poolRules.startsFromRoundId))
      .where(
        and(
          eq(pools.seasonId, first.seasonId),
          or(isNull(startRound.id), lte(startRound.number, first.number)),
          eq(memberships.status, 'active'),
          isNotNull(memberships.userId),
          ne(users.reminder, 'off'),
          sql`not ${alreadyReminded}`,
        ),
      )
      .orderBy(asc(pools.name), asc(pools.id));
    const counted = leagues.filter((league) => league.kind !== 'competition' || league.typedScore);
    if (counted.length === 0) continue;

    const parts = await db
      .select({
        userId: picks.userId,
        matchId: picks.matchId,
        tap: sql<boolean>`${picks.sideCiphertext} is not null or ${picks.side} is not null`,
        score: sql<boolean>`${picks.scoreCiphertext} is not null or ${picks.homeGoals} is not null`,
      })
      .from(picks)
      .where(
        and(
          inArray(picks.matchId, pickable),
          inArray(
            picks.userId,
            counted.map((league) => league.userId),
          ),
        ),
      );
    const partsOf = new Map(parts.map((part) => [`${part.userId}:${part.matchId}`, part]));

    for (const userId of new Set(counted.map((league) => league.userId))) {
      const mine = counted.filter((league) => league.userId === userId);
      const [player] = mine;
      if (!player) continue;
      const needsTap = mine.some((league) => league.pickStyle === 'home_away');
      const needsScore = mine.some((league) => league.pickStyle === 'score');
      const missing = pickable.filter((matchId) => {
        const part = partsOf.get(`${userId}:${matchId}`);
        return (needsTap && !part?.tap) || (needsScore && !part?.score);
      }).length;
      if (missing === 0) continue;
      candidates.push({
        userId,
        roundId,
        email: player.email,
        timeZone: player.timeZone,
        reminder: player.reminder,
        reminderTime: player.reminderTime,
        leagueNames: mine.map((league) => league.poolName),
        roundTitle: `${first.roundLabel} ${String(first.number)}`,
        deadline: window.deadline,
        missing,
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
