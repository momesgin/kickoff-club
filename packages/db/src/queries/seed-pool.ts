import { randomBytes } from 'node:crypto';

import { and, desc, eq, inArray } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export interface SeedPerson {
  /** Starting display name; the person can change it on the welcome step. */
  readonly name: string;
  readonly email: string;
}

export interface SeedPoolInput {
  /** e.g. `premier-league`. The fixtures sync must have loaded its season first. */
  readonly competitionSlug: string;
  readonly poolName: string;
  readonly description?: string;
  readonly prizeNote?: string;
  readonly rules: {
    readonly pickStyle: 'home_away' | 'home_draw_away';
    readonly pointsPerCorrectPick: number;
    readonly missedPickPoints: number;
  };
  readonly admin: SeedPerson;
  readonly players: readonly SeedPerson[];
  readonly now: Date;
}

export interface SeedPoolResult {
  readonly poolId: string;
  readonly inviteCode: string;
  readonly poolCreated: boolean;
  /** Emails that got a new account. */
  readonly usersCreated: readonly string[];
  /** Emails that joined the pool on this run. */
  readonly membersAdded: readonly string[];
}

/** A code for the invite link: 16 random bytes, URL-safe. */
const newInviteCode = () => randomBytes(16).toString('base64url');

/**
 * Creates a pool with its rules, admin and players, before the admin screens exist (#30). Safe to
 * run again: the pool is found by season and name, people by email, and only what is missing is
 * added. It never changes what is already there, such as a name someone chose, a role or rules.
 *
 * People get accounts with an unconfirmed email and no welcome step done, so their first sign-in
 * with an emailed code confirms the address and asks for their name and time zone.
 */
export const seedPool = (db: Database, input: SeedPoolInput): Promise<SeedPoolResult> =>
  db.transaction(async (tx) => {
    const [season] = await tx
      .select({ id: seasons.id })
      .from(seasons)
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .where(eq(competitions.slug, input.competitionSlug))
      .orderBy(desc(seasons.startsOn))
      .limit(1);
    if (!season) {
      throw new Error(
        `No season for "${input.competitionSlug}" yet. Run the fixtures sync first, then seed.`,
      );
    }

    const people = [input.admin, ...input.players].map((person) => ({
      name: person.name.trim(),
      email: person.email.trim().toLowerCase(),
    }));
    const emails = people.map((person) => person.email);
    if (new Set(emails).size !== emails.length) {
      throw new Error('The same email appears twice in the member list.');
    }

    const existingUsers = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(inArray(users.email, emails));
    const known = new Set(existingUsers.map((user) => user.email));
    const newPeople = people.filter((person) => !known.has(person.email));
    const createdUsers =
      newPeople.length > 0
        ? await tx
            .insert(users)
            .values(newPeople.map((person) => ({ ...person, createdAt: input.now })))
            .returning({ id: users.id, email: users.email })
        : [];
    const userIds = new Map(
      [...existingUsers, ...createdUsers].map((user) => [user.email, user.id] as const),
    );
    const idOf = (email: string) => {
      const id = userIds.get(email);
      if (!id) throw new Error(`No account for ${email}`);
      return id;
    };
    const adminId = idOf(people[0]?.email ?? '');

    const [existingPool] = await tx
      .select({ id: pools.id, inviteCode: pools.inviteCode })
      .from(pools)
      .where(and(eq(pools.seasonId, season.id), eq(pools.name, input.poolName)));
    const pool =
      existingPool ??
      (
        await tx
          .insert(pools)
          .values({
            seasonId: season.id,
            name: input.poolName,
            description: input.description,
            prizeNote: input.prizeNote,
            inviteCode: newInviteCode(),
            createdBy: adminId,
          })
          .returning({ id: pools.id, inviteCode: pools.inviteCode })
      )[0];
    if (!pool) throw new Error('The pool was not created.');
    await tx
      .insert(poolRules)
      .values({ poolId: pool.id, ...input.rules })
      .onConflictDoNothing();

    const members = await tx
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(eq(memberships.poolId, pool.id));
    const inPool = new Set(members.map((member) => member.userId));
    const joining = people.filter((person) => !inPool.has(idOf(person.email)));
    if (joining.length > 0) {
      await tx.insert(memberships).values(
        joining.map((person) => ({
          poolId: pool.id,
          userId: idOf(person.email),
          role: person.email === people[0]?.email ? ('admin' as const) : ('player' as const),
          status: 'active' as const,
          joinedAt: input.now,
        })),
      );
    }

    return {
      poolId: pool.id,
      inviteCode: pool.inviteCode,
      poolCreated: !existingPool,
      usersCreated: createdUsers.map((user) => user.email),
      membersAdded: joining.map((person) => person.email),
    };
  });
