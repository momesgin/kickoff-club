import { computeStandings, movement, tapForScore } from '@kickoff/core';
import { and, asc, eq, gte, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { addPlayersToCompetitionLeagues } from './competition-leagues.ts';
import { savePoolLogo } from './pool-logos.ts';
import { lockDueRounds } from './reveal.ts';
import { seedPool } from './seed-pool.ts';
import { loadPoolScoring, saveStandings } from './standings.ts';
import { fillTestPicks } from './test-pool.ts';

import type { Database } from '../database.ts';
import type { SeedPerson } from './seed-pool.ts';
import type { StandingsInput } from '@kickoff/core';

/** The fake players. Their addresses are `test-<name>@example.com`. */
const NAMES = ['Ali', 'Kam', 'Sara', 'Jo', 'Priya', 'Tom', 'Lena', 'Ravi'];
/** How many of them are in the Home/Away league too. */
const HOME_AWAY_PLAYERS = 5;
/** The Home/Away league moved to the app partway through, like Brothers: it counts from here. */
const HOME_AWAY_FIRST_ROUND = 10;
/** Points from before the app: the admin's first, then each player's in the order of `NAMES`. */
const STARTING_POINTS = [52, 50, 47, 45, 44, 40];
/** People in the Home/Away league who haven't joined yet, for trying out the merge. */
const WAITING = [
  { name: 'Max', startingPoints: 41 },
  { name: 'Zoe', startingPoints: 38 },
];

export const TEST_LEAGUE_NAMES = {
  score: 'Office Picks',
  homeAway: 'Sunday Group',
} as const;

/**
 * More fake players, so EPL counts as a big league (more than 12 players) and public leagues have
 * people in them. They are in EPL and the public leagues below, not in your leagues.
 */
const CROWD = [
  'Omar',
  'Hana',
  'Leo',
  'Mia',
  'Dev',
  'Nina',
  'Sofia',
  'Eva',
  'Raj',
  'Ivy',
  'Ben',
  'Lucy',
  'Arash',
  'Chloe',
  'Felix',
  'Grace',
  'Hugo',
  'Isla',
  'Jack',
  'Kira',
  'Luca',
  'Maya',
  'Noah',
  'Olga',
  'Pablo',
  'Rosa',
  'Theo',
  'Uma',
  'Victor',
  'Yara',
];

/**
 * Public leagues anyone can find in search and join (#567), each made by a fake player so you
 * can try joining one. `from` and `size` pick their people from `CROWD`; the first is the admin.
 */
export const TEST_PUBLIC_LEAGUES = [
  { name: 'Weekend Warriors', from: 0, size: 18 },
  { name: 'Vancouver Footy Fans', from: 10, size: 12 },
  { name: 'Late Kickoff Crew', from: 20, size: 8 },
  { name: 'Clean Sheet Club', from: 25, size: 5 },
] as const;

export interface TestDataInput {
  /** e.g. `premier-league`. The fixtures sync must have loaded its season first. */
  readonly competitionSlug: string;
  /** You, as admin of your test leagues. Without it, a fake admin. */
  readonly admin?: SeedPerson;
  /**
   * Also make the Home/Away league (Sunday Group). Off by default, so demos show score leagues
   * only, with no Home/Away notes.
   */
  readonly homeAway?: boolean;
  /** The same seed gives the same picks. */
  readonly seed: number;
  readonly now: Date;
}

export interface TestDataResult {
  readonly leagues: readonly {
    readonly name: string;
    readonly inviteCode: string;
    readonly created: boolean;
  }[];
  readonly roundsLocked: number;
  readonly playersAddedToCompetitionLeagues: number;
  readonly picksAdded: number;
  readonly tapsAdded: number;
  readonly standingsChanged: number;
}

/**
 * Fills a local database with data to try the app with (#517): fake players who are in the
 * competition league (EPL) like everyone, a score league with you as admin, four public leagues of
 * other fake players to find in search (#567), a pick for each player in every locked round, and
 * every league's table. With `homeAway`, also a Home/Away league with you as admin: it counts from
 * round 10 with starting points and two people waiting to join, like Brothers, and its players'
 * picks also get the Home or Away their score gives, as the app saves them (#483). Safe to run
 * again: only what is missing is added. For local test data only.
 */
export const makeTestData = async (db: Database, input: TestDataInput): Promise<TestDataResult> => {
  const { now } = input;
  const locked = await lockDueRounds(db, now);
  const admin = input.admin ?? { name: 'Sam', email: 'test-sam@example.com' };
  const person = (name: string) => ({ name, email: `test-${name.toLowerCase()}@example.com` });
  const players = NAMES.map(person);
  const crowd = CROWD.map(person);
  const description = 'Fake players and random picks for local testing.';
  const rules = { pointsPerCorrectPick: 1, missedPickPoints: 0 };

  const score = await seedPool(db, {
    competitionSlug: input.competitionSlug,
    poolName: TEST_LEAGUE_NAMES.score,
    description,
    rules: { pickStyle: 'score', ...rules },
    admin,
    players,
    now,
  });
  const homeAway = input.homeAway
    ? await seedPool(db, {
        competitionSlug: input.competitionSlug,
        poolName: TEST_LEAGUE_NAMES.homeAway,
        description,
        rules: { pickStyle: 'home_away', ...rules },
        admin,
        players: players.slice(0, HOME_AWAY_PLAYERS),
        now,
      })
    : undefined;
  if (homeAway?.poolCreated) {
    const order = [admin, ...players].map((member) => member.email.toLowerCase());
    await startPartway(db, homeAway.poolId, order, now);
  }

  const publicLeagues = [];
  for (const league of TEST_PUBLIC_LEAGUES) {
    const [leagueAdmin, ...members] = crowd.slice(league.from, league.from + league.size);
    if (!leagueAdmin) throw new Error(`No admin for ${league.name}.`);
    const made = await seedPool(db, {
      competitionSlug: input.competitionSlug,
      poolName: league.name,
      description: 'A public league of fake players for local testing.',
      rules: { pickStyle: 'score', ...rules },
      admin: leagueAdmin,
      players: members,
      now,
    });
    if (made.poolCreated) {
      await db
        .update(pools)
        .set({ visibility: 'public', updatedAt: now })
        .where(eq(pools.id, made.poolId));
    }
    publicLeagues.push({ name: league.name, ...made });
  }

  // Fake players skip the welcome step, so they are in EPL like every player.
  const fakeEmails = [...players, ...crowd].map((player) => player.email);
  if (input.admin === undefined) fakeEmails.push(admin.email);
  const welcomed = await db
    .update(users)
    .set({ onboardedAt: now, updatedAt: now })
    .where(and(inArray(users.email, fakeEmails), isNull(users.onboardedAt)))
    .returning({ id: users.id });
  let addedToCompetition = 0;
  for (const user of welcomed) {
    addedToCompetition += await addPlayersToCompetitionLeagues(db, { now, userId: user.id });
  }

  // One pick counts in every league (#445), so the score league's players get all of them.
  let picksAdded = await fillTestPicks(db, { poolId: score.poolId, seed: input.seed });
  // A different seed for each public league, so its players don't copy the score league's picks.
  for (const [index, league] of publicLeagues.entries()) {
    picksAdded += await fillTestPicks(db, {
      poolId: league.poolId,
      seed: input.seed * 100 + index + 1,
    });
  }
  const tapsAdded = homeAway ? await addTapsFromScores(db, homeAway.poolId) : 0;

  const [season] = await db
    .select({ seasonId: pools.seasonId })
    .from(pools)
    .where(eq(pools.id, score.poolId));
  const competitionLeagues = season
    ? await db
        .select({ id: pools.id })
        .from(pools)
        .where(and(eq(pools.seasonId, season.seasonId), eq(pools.kind, 'competition')))
    : [];
  let standingsChanged = 0;
  for (const poolId of [
    score.poolId,
    ...(homeAway ? [homeAway.poolId] : []),
    ...publicLeagues.map((league) => league.poolId),
    ...competitionLeagues.map((p) => p.id),
  ]) {
    const scoring = await loadPoolScoring(db, poolId);
    if (scoring) standingsChanged += await saveStandings(db, poolId, computeStandings(scoring));
  }

  return {
    leagues: [
      { name: TEST_LEAGUE_NAMES.score, inviteCode: score.inviteCode, created: score.poolCreated },
      ...(homeAway
        ? [
            {
              name: TEST_LEAGUE_NAMES.homeAway,
              inviteCode: homeAway.inviteCode,
              created: homeAway.poolCreated,
            },
          ]
        : []),
      ...publicLeagues.map((league) => ({
        name: league.name,
        inviteCode: league.inviteCode,
        created: league.poolCreated,
      })),
    ],
    roundsLocked: locked.length,
    playersAddedToCompetitionLeagues: addedToCompetition,
    picksAdded,
    tapsAdded,
    standingsChanged,
  };
};

/**
 * A new Home/Away league counts from round 10, with starting points (in `order`, by email) and
 * people waiting to join.
 */
const startPartway = async (db: Database, poolId: string, order: readonly string[], now: Date) => {
  const [first] = await db
    .select({ id: rounds.id })
    .from(rounds)
    .innerJoin(pools, eq(pools.seasonId, rounds.seasonId))
    .where(and(eq(pools.id, poolId), gte(rounds.number, HOME_AWAY_FIRST_ROUND)))
    .orderBy(asc(rounds.number))
    .limit(1);
  if (first) {
    await db
      .update(poolRules)
      .set({ startsFromRoundId: first.id })
      .where(eq(poolRules.poolId, poolId));
  }
  const members = await db
    .select({ id: memberships.id, email: users.email })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.poolId, poolId));
  for (const member of members) {
    await db
      .update(memberships)
      .set({ startingPoints: STARTING_POINTS[order.indexOf(member.email)] ?? 0, updatedAt: now })
      .where(eq(memberships.id, member.id));
  }
  await db.insert(memberships).values(
    WAITING.map((person) => ({
      poolId,
      placeholderName: person.name,
      startingPoints: person.startingPoints,
      role: 'player' as const,
      status: 'active' as const,
      joinedAt: now,
    })),
  );
};

/**
 * Gives each open score of a Home/Away league's players the tap it sets in the app: Home for a
 * home win, Away for an away win or a draw (#483). Returns how many taps were added.
 */
const addTapsFromScores = async (db: Database, poolId: string): Promise<number> => {
  const members = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        isNotNull(memberships.userId),
      ),
    );
  const userIds = members.flatMap(({ userId }) => (userId === null ? [] : [userId]));
  if (userIds.length === 0) return 0;
  const rows = await db
    .select({
      id: picks.id,
      homeGoals: picks.homeGoals,
      awayGoals: picks.awayGoals,
    })
    .from(picks)
    .where(
      and(
        inArray(picks.userId, userIds),
        isNull(picks.side),
        isNull(picks.sideCiphertext),
        isNotNull(picks.scoreRevealedAt),
      ),
    );
  const byTap = { home: [] as string[], away: [] as string[] };
  for (const row of rows) {
    if (row.homeGoals === null || row.awayGoals === null) continue;
    byTap[tapForScore({ home: row.homeGoals, away: row.awayGoals })].push(row.id);
  }
  for (const side of ['home', 'away'] as const) {
    const ids = byTap[side];
    // In batches, to stay well under Postgres's limit on values in one statement.
    for (let start = 0; start < ids.length; start += 1000) {
      await db
        .update(picks)
        .set({ side, sideRevealedAt: sql`${picks.scoreRevealedAt}` })
        .where(inArray(picks.id, ids.slice(start, start + 1000)));
    }
  }
  return byTap.home.length + byTap.away.length;
};

/**
 * Deletes one player's picks for every round that hasn't locked yet, so an end-to-end test can
 * start from an empty week (#579). Picks are sealed, so the app itself can't show or clear a pick
 * saved from another browser. Returns how many it deleted. For local test data only.
 */
export const clearOpenPicks = async (db: Database, email: string): Promise<number> => {
  const open = db
    .select({ id: matches.id })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(isNull(rounds.lockedAt));
  const player = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()));
  const deleted = await db
    .delete(picks)
    .where(and(inArray(picks.userId, player), inArray(picks.matchId, open)))
    .returning({ id: picks.id });
  return deleted.length;
};

/**
 * Takes one player out of every public league they joined (not one they run), marked left as if
 * they had left themselves, so an end-to-end test can find and join one again (#579). Returns how
 * many. For local test data only.
 */
export const leavePublicLeagues = async (db: Database, email: string): Promise<number> => {
  const player = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()));
  const publicLeagues = db
    .select({ id: pools.id })
    .from(pools)
    .where(and(eq(pools.kind, 'private'), eq(pools.visibility, 'public')));
  const now = new Date();
  const left = await db
    .update(memberships)
    .set({ status: 'left', role: 'player', leftAt: now, updatedAt: now })
    .where(
      and(
        inArray(memberships.userId, player),
        inArray(memberships.poolId, publicLeagues),
        eq(memberships.status, 'active'),
        ne(memberships.role, 'admin'),
      ),
    )
    .returning({ id: memberships.id });
  return left.length;
};

/**
 * Leaves the test score league with exactly one imported player, by this name, so a demo can ask
 * the assistant to rename them every time it runs. For local test data only.
 */
export const setImportedPlayer = async (
  db: Database,
  { name, now }: { readonly name: string; readonly now: Date },
): Promise<void> => {
  const [league] = await db
    .select({ id: pools.id })
    .from(pools)
    .where(eq(pools.name, TEST_LEAGUE_NAMES.score));
  if (!league) throw new Error(`No ${TEST_LEAGUE_NAMES.score} league: run db:test-data first.`);
  await db
    .delete(memberships)
    .where(and(eq(memberships.poolId, league.id), isNull(memberships.userId)));
  await db.insert(memberships).values({
    poolId: league.id,
    placeholderName: name,
    role: 'player',
    status: 'active',
    joinedAt: now,
  });
};

/**
 * Gives the test score league its own logo, as its admin's upload would, so it doesn't look the
 * same as the other test league. For local test data only.
 */
export const saveTestLeagueLogo = async (
  db: Database,
  { email, png, now }: { readonly email: string; readonly png: Uint8Array; readonly now: Date },
): Promise<void> => {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()));
  const [league] = await db
    .select({ id: pools.id })
    .from(pools)
    .where(eq(pools.name, TEST_LEAGUE_NAMES.score));
  if (!user || !league) {
    throw new Error(`No player or no ${TEST_LEAGUE_NAMES.score} league: run db:test-data first.`);
  }
  await savePoolLogo(db, {
    poolId: league.id,
    uploadedBy: user.id,
    image: png,
    contentType: 'image/png',
    now,
  });
};

/** How far each player moved in the table in the latest round. */
const latestMoves = (scoring: StandingsInput): number[] => {
  const [before, latest] = scoring.rounds.slice(-2);
  if (!before || !latest) return [];
  const rows = computeStandings(scoring);
  const previous = new Map(
    rows.filter((row) => row.roundId === before.id).map((row) => [row.membershipId, row.rank]),
  );
  return rows
    .filter((row) => row.roundId === latest.id)
    .map((row) => movement(row.rank, previous.get(row.membershipId)));
};

/**
 * Makes the test score league's table show a player going up and one going down in the latest
 * round, as random picks often leave everyone in place. One fake player gets just enough of that
 * round's scores exactly right to pass someone. Returns whether the table shows both. Safe to run
 * again: a table that already does stays as it is. For local test data only.
 */
export const showTableMoves = async (db: Database): Promise<boolean> => {
  const [league] = await db
    .select({ id: pools.id })
    .from(pools)
    .where(eq(pools.name, TEST_LEAGUE_NAMES.score));
  const scoring = league && (await loadPoolScoring(db, league.id));
  const latest = scoring?.rounds.at(-1);
  if (!scoring || !latest) return false;
  const showsBoth = (moves: readonly number[]) =>
    moves.some((move) => move > 0) && moves.some((move) => move < 0);
  if (showsBoth(latestMoves(scoring))) return true;

  const fake = await db
    .select({ membershipId: memberships.id, userId: users.id })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(
      and(
        inArray(memberships.id, [...scoring.players]),
        inArray(
          users.email,
          NAMES.map((name) => `test-${name.toLowerCase()}@example.com`),
        ),
      ),
    )
    .orderBy(asc(memberships.createdAt), asc(memberships.id));

  // The fewest changed picks that do it, whoever they belong to.
  for (let changes = 1; changes <= latest.matches.length; changes += 1) {
    for (const { membershipId, userId } of fake) {
      const own = scoring.picks.get(membershipId);
      const exact = latest.matches
        .flatMap(({ id, score }) => {
          const pick = own?.get(id);
          if (!score || !pick?.score) return [];
          const same = pick.score.home === score.home && pick.score.away === score.away;
          return same ? [] : [{ matchId: id, score, pick: { ...pick, score } }];
        })
        .slice(0, changes);
      if (exact.length < changes) continue;
      const changed = new Map([
        ...(own ?? []),
        ...exact.map(({ matchId, pick }) => [matchId, pick] as const),
      ]);
      const moved = { ...scoring, picks: new Map([...scoring.picks, [membershipId, changed]]) };
      if (!showsBoth(latestMoves(moved))) continue;

      for (const { matchId, score, pick } of exact) {
        await db
          .update(picks)
          .set({
            homeGoals: score.home,
            awayGoals: score.away,
            // A Home/Away league's tap follows the score.
            ...(pick.tap !== null && { side: tapForScore(score) }),
          })
          .where(and(eq(picks.userId, userId), eq(picks.matchId, matchId)));
      }
      // A pick counts in every league its player is in.
      const leagues = await db
        .select({ poolId: memberships.poolId })
        .from(memberships)
        .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')));
      for (const { poolId } of leagues) {
        const again = await loadPoolScoring(db, poolId);
        if (again) await saveStandings(db, poolId, computeStandings(again));
      }
      return true;
    }
  }
  return false;
};
