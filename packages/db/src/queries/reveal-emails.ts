import { and, eq, gt, isNotNull, or, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { revealEmailsSent } from '../schema/reminders.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { PickStyle } from '@kickoff/core';

/**
 * Rounds that locked longer ago than this never send: when the feature first goes live, or after
 * an outage, nobody gets a "picks are open" email for a weekend that is long over.
 */
const FRESH_FOR_MS = 2 * 24 * 60 * 60 * 1000;

export interface RevealEmailCandidate {
  readonly membershipId: string;
  /** Whose picks to show: a pick belongs to the player, not the pool (#445). */
  readonly userId: string;
  readonly roundId: string;
  readonly email: string;
  readonly timeZone: string;
  /** Include the player's own picks (receipts on). */
  readonly receiptEmails: boolean;
  /** Say everyone's picks are open (reveal alerts on). */
  readonly revealAlerts: boolean;
  readonly poolId: string;
  readonly poolName: string;
  /** How the pool reads the picks: a home/away pool reads a draw as away. */
  readonly pickStyle: PickStyle;
  /** "Matchweek 15". */
  readonly roundTitle: string;
  readonly roundNumber: number;
  readonly lockedAt: Date;
}

/**
 * Players owed a "picks are open" email: active, with receipts or reveal alerts on, in a pool
 * whose table includes a round that locked in the last two days, and not sent one for it yet.
 * The table only includes a round once every pick in it is open, so the email never goes out
 * while a pick is still sealed.
 */
export const listRevealEmailCandidates = async (
  db: Database,
  now: Date,
): Promise<RevealEmailCandidate[]> => {
  const since = new Date(now.getTime() - FRESH_FOR_MS);
  const alreadySent = sql`exists (
    select 1 from ${revealEmailsSent}
    where ${revealEmailsSent.membershipId} = ${memberships.id}
      and ${revealEmailsSent.roundId} = ${rounds.id}
  )`;
  const rows = await db
    .select({
      membershipId: memberships.id,
      userId: users.id,
      roundId: rounds.id,
      email: users.email,
      timeZone: users.timeZone,
      receiptEmails: users.receiptEmails,
      revealAlerts: users.revealAlerts,
      poolId: pools.id,
      poolName: pools.name,
      pickStyle: poolRules.pickStyle,
      roundLabel: competitions.roundLabel,
      roundNumber: rounds.number,
      lockedAt: rounds.lockedAt,
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .innerJoin(users, eq(users.id, memberships.userId))
    .innerJoin(pools, eq(pools.id, roundStandings.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .innerJoin(seasons, eq(seasons.id, rounds.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(
      and(
        eq(memberships.status, 'active'),
        isNotNull(rounds.lockedAt),
        gt(rounds.lockedAt, since),
        or(eq(users.receiptEmails, true), eq(users.revealAlerts, true)),
        sql`not ${alreadySent}`,
      ),
    );

  return rows.flatMap(({ roundLabel, lockedAt, ...row }) =>
    lockedAt === null
      ? []
      : [{ ...row, lockedAt, roundTitle: `${roundLabel} ${String(row.roundNumber)}` }],
  );
};

/** Records that the email is going out. False when another run already sent it. */
export const claimRevealEmail = async (
  db: Database,
  { membershipId, roundId, now }: { membershipId: string; roundId: string; now: Date },
): Promise<boolean> => {
  const claimed = await db
    .insert(revealEmailsSent)
    .values({ membershipId, roundId, sentAt: now })
    .onConflictDoNothing()
    .returning({ membershipId: revealEmailsSent.membershipId });
  return claimed.length > 0;
};

/** Gives a claim back after the email failed to send, so the next run tries again. */
export const releaseRevealEmail = async (
  db: Database,
  { membershipId, roundId }: { membershipId: string; roundId: string },
): Promise<void> => {
  await db
    .delete(revealEmailsSent)
    .where(
      and(eq(revealEmailsSent.membershipId, membershipId), eq(revealEmailsSent.roundId, roundId)),
    );
};
