import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';
import { rounds, seasons } from './competitions.ts';
import { users } from './users.ts';

import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/**
 * `private`: a league someone made, joined with its invite link. `competition`: the league that
 * Kickoff Club runs for one competition's season, like EPL (#450). Anyone joins it with one tap,
 * it has no creator and no admin, and nobody can leave it before the season ends.
 */
export const poolKind = pgEnum('pool_kind', ['private', 'competition']);

/**
 * Who can join a league someone made (#527). `private`: with the invite link or code, at once or
 * after the admin approves (`join_approval`). `public`: anyone can find it in search and join at
 * once. A competition league (EPL) keeps `private` here and is shown as public by its kind.
 */
export const poolVisibility = pgEnum('pool_visibility', ['private', 'public']);

/** A group of players picking one season together. No money is held; the prize is a note. */
export const pools = pgTable(
  'pools',
  {
    id: id(),
    seasonId: uuid('season_id')
      .notNull()
      .references(() => seasons.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    kind: poolKind('kind').notNull().default('private'),
    visibility: poolVisibility('visibility').notNull().default('private'),
    /**
     * The admin approves each new player of a private league. Off, the invite link lets people in at
     * once (#713). Someone who left, was removed or was declined always waits for approval.
     */
    joinApproval: boolean('join_approval').notNull().default(false),
    description: text('description'),
    prizeNote: text('prize_note'),
    /** Random code in the invite link. Rotating it cancels old links. */
    inviteCode: text('invite_code').notNull().unique(),
    /** Who created the pool. Kept as null if that person deletes their account. */
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    /**
     * The pool of last season that this one was started from (#413). At most one pool per pool
     * before it, so the next season can only be started once. Kept as null if that pool is
     * deleted.
     */
    previousPoolId: uuid('previous_pool_id')
      .unique()
      .references((): AnyPgColumn => pools.id, { onDelete: 'set null' }),
    /**
     * The earliest round number whose table rows need working out again, or null when the table
     * is up to date. Database triggers set it when a pick opens, a round locks, a result or match
     * status changes, or a player joins or leaves (migration 0026). The reveal job clears it once
     * it has scored the pool.
     */
    rescoreFromRound: integer('rescore_from_round'),
    /** Goes up with every change above, so the job only clears what it has scored. */
    rescoreVersion: integer('rescore_version').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check('pools_name_length', sql`char_length(${t.name}) between 1 and 40`),
    check('pools_competition_no_creator', sql`${t.kind} = 'private' or ${t.createdBy} is null`),
    check(
      'pools_competition_not_listed',
      sql`${t.kind} = 'private' or ${t.visibility} = 'private'`,
    ),
    index('pools_season_idx').on(t.seasonId),
    // One competition league per season, so making it twice changes nothing.
    uniqueIndex('pools_competition_season_unique')
      .on(t.seasonId)
      .where(sql`${t.kind} = 'competition'`),
  ],
);

export const pickStyle = pgEnum('pick_style', ['score', 'home_away']);

/** How a pool scores. One row per pool; it locks when the first round of the pool kicks off. */
export const poolRules = pgTable(
  'pool_rules',
  {
    poolId: uuid('pool_id')
      .primaryKey()
      .references(() => pools.id, { onDelete: 'cascade' }),
    /**
     * `score`: players type the score, 3 for the exact score and 1 for the right result. Every new
     * league. `home_away`: players tap Home or Away and a draw counts for Away; only the friends'
     * league that started before score picks, until its season ends.
     */
    pickStyle: pickStyle('pick_style').notNull().default('score'),
    /** Only home/away leagues read these two. Score leagues are always 3 / 1 / 0. */
    pointsPerCorrectPick: integer('points_per_correct_pick').notNull().default(1),
    missedPickPoints: integer('missed_pick_points').notNull().default(0),
    /** First round that counts. Null means the whole season. */
    startsFromRoundId: uuid('starts_from_round_id').references(() => rounds.id, {
      onDelete: 'restrict',
    }),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check('pool_rules_points_positive', sql`${t.pointsPerCorrectPick} > 0`),
    check('pool_rules_missed_not_negative', sql`${t.missedPickPoints} >= 0`),
  ],
);

export const membershipRole = pgEnum('membership_role', ['admin', 'co_admin', 'player']);
export const membershipStatus = pgEnum('membership_status', ['pending', 'active', 'left']);

/**
 * A player's place in a pool. Imported history, or the admin, can create a placeholder (no user
 * yet, only a name) that a person claims when they join, so their past points carry over.
 */
export const memberships = pgTable(
  'memberships',
  {
    id: id(),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    /** Deleting an account deletes the person's memberships and, with them, their picks. */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    /** Name from an import, used until a user claims the row. */
    placeholderName: text('placeholder_name'),
    role: membershipRole('role').notNull().default('player'),
    status: membershipStatus('status').notNull().default('pending'),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
    leftAt: timestamp('left_at', { withTimezone: true }),
    /**
     * Points the player brings from before the pool's first counted round (#443), when a league
     * moves to the app partway through a season. Added to every total; the admin can change it
     * until that round locks.
     */
    startingPoints: integer('starting_points').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check('memberships_starting_points_not_negative', sql`${t.startingPoints} >= 0`),
    // A person is in a pool at most once; placeholders (no user) are exempt.
    uniqueIndex('memberships_pool_user_unique')
      .on(t.poolId, t.userId)
      .where(sql`${t.userId} is not null`),
    check(
      'memberships_user_or_placeholder',
      sql`${t.userId} is not null or char_length(${t.placeholderName}) between 1 and 30`,
    ),
    index('memberships_pool_idx').on(t.poolId),
    index('memberships_user_idx').on(t.userId),
  ],
);

/**
 * Someone a pool's admin invited by email. Signing in with that (verified) address joins the pool
 * without waiting for approval. The row goes once it is used or cancelled, so the address is only
 * kept while the invite is open.
 */
export const poolEmailInvites = pgTable(
  'pool_email_invites',
  {
    id: id(),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    /** The admin who sent it. Kept as null if they delete their account. */
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('pool_email_invites_pool_email_unique').on(t.poolId, t.email),
    check('pool_email_invites_email_lowercase', sql`${t.email} = lower(${t.email})`),
    index('pool_email_invites_email_idx').on(t.email),
  ],
);
