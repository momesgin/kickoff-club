import { computeStandings, tapForScore } from '@kickoff/core';
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { makeCompetitionLeagues } from './competition-leagues.ts';
import { findPoolLogo } from './pool-logos.ts';
import { joinPublicPool, searchPublicPools } from './public-pools.ts';
import { loadPoolScoring } from './standings.ts';
import {
  clearOpenPicks,
  leavePublicLeagues,
  makeTestData,
  saveTestLeagueLogo,
  setImportedPlayer,
  showTableMoves,
  TEST_LEAGUE_NAMES,
  TEST_PUBLIC_LEAGUES,
} from './test-data.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-21T12:00:00Z');
const lockedAt = new Date('2026-12-01T11:00:00Z');
const me = { name: 'Mo', email: 'mo@example.com' };

describe('local test data', () => {
  let connection: DatabaseConnection;
  let competitionLeagueId: string;

  /** Active people in a league, by email; placeholders by name. */
  const membersOf = async (poolId: string) =>
    connection.db
      .select({
        email: users.email,
        placeholder: memberships.placeholderName,
        role: memberships.role,
        startingPoints: memberships.startingPoints,
      })
      .from(memberships)
      .leftJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')));

  const leagueId = async (name: string) => {
    const [pool] = await connection.db
      .select({ id: pools.id })
      .from(pools)
      .where(eq(pools.name, name));
    if (!pool) throw new Error(`no league ${name}`);
    return pool.id;
  };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const make = fixtures(connection.db);
    // A Premier League season with 12 played rounds of 2 matches and one open round.
    const first = await make.round(1, { externalId: 'PL' });
    const [season] = await connection.db
      .select({ competitionId: seasons.competitionId })
      .from(seasons)
      .where(eq(seasons.id, first.seasonId));
    await connection.db
      .update(competitions)
      .set({ slug: 'premier-league', shortName: 'EPL' })
      .where(eq(competitions.id, season?.competitionId ?? ''));
    const roundIds = [first.id];
    for (let number = 2; number <= 13; number += 1) {
      const [round] = await connection.db
        .insert(rounds)
        .values({ seasonId: first.seasonId, number })
        .returning({ id: rounds.id });
      roundIds.push(round?.id ?? '');
    }
    for (const [index, roundId] of roundIds.entries()) {
      const played = index < 12;
      if (played) {
        await connection.db.update(rounds).set({ lockedAt }).where(eq(rounds.id, roundId));
      }
      for (let n = 0; n < 2; n += 1) {
        const match = await make.match({
          roundId,
          kickoffAt: played
            ? new Date(Date.UTC(2026, 7, 16 + 7 * index, 12 + n))
            : new Date(Date.UTC(2026, 11, 27, 12 + n)),
          status: played ? 'finished' : 'scheduled',
        });
        if (played) {
          await connection.db
            .insert(results)
            .values({ matchId: match.id, homeScore: n + 1, awayScore: 1 });
        }
      }
    }
    await makeCompetitionLeagues(connection.db, now);
    competitionLeagueId = await leagueId('Everyone’s EPL');
  });

  afterAll(async () => {
    await connection.close();
  });

  it('makes a score league with you as admin, and no Home/Away league unless asked', async () => {
    const result = await makeTestData(connection.db, {
      competitionSlug: 'premier-league',
      admin: me,
      seed: 1,
      now,
    });

    expect(result.leagues.map((league) => [league.name, league.created])).toEqual([
      [TEST_LEAGUE_NAMES.score, true],
      ...TEST_PUBLIC_LEAGUES.map((league) => [league.name, true]),
    ]);
    expect(result.tapsAdded).toBe(0);
    const homeAwayLeagues = await connection.db
      .select({ id: poolRules.poolId })
      .from(poolRules)
      .where(eq(poolRules.pickStyle, 'home_away'));
    expect(homeAwayLeagues).toEqual([]);
    const score = await membersOf(await leagueId(TEST_LEAGUE_NAMES.score));
    expect(score).toHaveLength(9);
    expect(score.find((member) => member.email === me.email)?.role).toBe('admin');
  });

  it('adds the Home/Away league when asked, counting from round 10 like Brothers', async () => {
    const result = await makeTestData(connection.db, {
      competitionSlug: 'premier-league',
      admin: me,
      seed: 1,
      homeAway: true,
      now,
    });

    expect(result.leagues.map((league) => [league.name, league.created])).toEqual([
      [TEST_LEAGUE_NAMES.score, false],
      [TEST_LEAGUE_NAMES.homeAway, true],
      ...TEST_PUBLIC_LEAGUES.map((league) => [league.name, false]),
    ]);

    const homeAwayId = await leagueId(TEST_LEAGUE_NAMES.homeAway);
    const [rules] = await connection.db
      .select({ pickStyle: poolRules.pickStyle, first: rounds.number })
      .from(poolRules)
      .innerJoin(rounds, eq(rounds.id, poolRules.startsFromRoundId))
      .where(eq(poolRules.poolId, homeAwayId));
    expect(rules).toEqual({ pickStyle: 'home_away', first: 10 });
    const homeAway = await membersOf(homeAwayId);
    expect(homeAway).toHaveLength(8);
    expect(homeAway.find((member) => member.email === me.email)?.startingPoints).toBe(52);
    expect(homeAway.find((member) => member.email === 'test-ali@example.com')?.startingPoints).toBe(
      50,
    );
    expect(
      homeAway.filter((member) => member.placeholder !== null).map((m) => m.placeholder),
    ).toEqual(['Max', 'Zoe']);
  });

  it('makes public leagues of other fake players that you can find in search', async () => {
    const [mine] = await connection.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, me.email));
    const found = await searchPublicPools(connection.db, {
      userId: mine?.id ?? '',
      query: '',
      today: '2026-12-21',
    });
    expect(found.map((league) => [league.poolName, league.playerCount])).toEqual(
      TEST_PUBLIC_LEAGUES.map((league) => [league.name, league.size]),
    );
  });

  it('puts the fake players in EPL, enough for a big league, but leaves your welcome step to you', async () => {
    const epl = await membersOf(competitionLeagueId);
    // 8 players in your leagues and 30 more in the public leagues.
    expect(epl).toHaveLength(38);
    expect(epl.map((member) => member.email)).toEqual(
      expect.arrayContaining(
        ['ali', 'jo', 'kam', 'lena', 'priya', 'ravi', 'sara', 'tom', 'omar', 'yara'].map(
          (name) => `test-${name}@example.com`,
        ),
      ),
    );
    expect(epl.map((member) => member.email)).not.toContain(me.email);
    const [mine] = await connection.db
      .select({ onboardedAt: users.onboardedAt })
      .from(users)
      .where(eq(users.email, me.email));
    expect(mine?.onboardedAt).toBeNull();
  });

  it('saves a score for each pick, and the Home or Away it gives for Home/Away players', async () => {
    const homeAway = (await membersOf(await leagueId(TEST_LEAGUE_NAMES.homeAway))).flatMap(
      (member) => (member.email === null ? [] : [member.email]),
    );
    const rows = await connection.db
      .select({
        email: users.email,
        side: picks.side,
        sideRevealedAt: picks.sideRevealedAt,
        homeGoals: picks.homeGoals,
        awayGoals: picks.awayGoals,
        scoreRevealedAt: picks.scoreRevealedAt,
      })
      .from(picks)
      .innerJoin(users, eq(users.id, picks.userId));

    // 39 people, 24 played matches, about one pick in twelve left out.
    expect(rows.length).toBeGreaterThan(780);
    expect(rows.length).toBeLessThan(936);
    expect(rows.every((row) => row.scoreRevealedAt?.getTime() === lockedAt.getTime())).toBe(true);
    for (const row of rows) {
      if (homeAway.includes(row.email)) {
        expect(row.side).toBe(tapForScore({ home: row.homeGoals ?? 0, away: row.awayGoals ?? 0 }));
        expect(row.sideRevealedAt).toEqual(lockedAt);
      } else {
        expect(row.side).toBeNull();
      }
    }
  });

  it('works out every league’s table', async () => {
    for (const poolId of [
      await leagueId(TEST_LEAGUE_NAMES.score),
      await leagueId(TEST_LEAGUE_NAMES.homeAway),
      ...(await Promise.all(TEST_PUBLIC_LEAGUES.map((league) => leagueId(league.name)))),
      competitionLeagueId,
    ]) {
      const rows = await connection.db
        .select({ roundId: roundStandings.roundId })
        .from(roundStandings)
        .where(eq(roundStandings.poolId, poolId));
      expect(rows.length).toBeGreaterThan(0);
    }
    // The Home/Away league counts from round 10, so its table has rounds 10 to 12 only.
    const homeAwayRounds = await connection.db
      .selectDistinct({ number: rounds.number })
      .from(roundStandings)
      .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
      .where(eq(roundStandings.poolId, await leagueId(TEST_LEAGUE_NAMES.homeAway)));
    expect(homeAwayRounds.map((row) => row.number).sort((a, b) => a - b)).toEqual([10, 11, 12]);
  });

  it('adds nothing when run again', async () => {
    const before = await connection.db.select({ id: picks.id }).from(picks);
    const placeholders = await connection.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(isNull(memberships.userId));

    const again = await makeTestData(connection.db, {
      competitionSlug: 'premier-league',
      admin: me,
      seed: 1,
      homeAway: true,
      now,
    });

    expect(again.leagues.every((league) => !league.created)).toBe(true);
    expect(again.picksAdded).toBe(0);
    expect(again.tapsAdded).toBe(0);
    expect(again.playersAddedToCompetitionLeagues).toBe(0);
    expect(await connection.db.select({ id: picks.id }).from(picks)).toHaveLength(before.length);
    expect(
      await connection.db
        .select({ id: memberships.id })
        .from(memberships)
        .where(isNull(memberships.userId)),
    ).toHaveLength(placeholders.length);
    const unrevealed = await connection.db
      .select({ id: picks.id })
      .from(picks)
      .where(and(isNotNull(picks.side), isNull(picks.sideRevealedAt)));
    expect(unrevealed).toEqual([]);
    expect(
      await connection.db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.email, ['test-sam@example.com'])),
    ).toEqual([]);
  });

  it('clears one player’s picks for the open week only', async () => {
    const [mine] = await connection.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, me.email));
    const userId = mine?.id ?? '';
    const [open] = await connection.db
      .select({ id: matches.id })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .where(isNull(rounds.lockedAt));
    await connection.db
      .insert(picks)
      .values({ userId, matchId: open?.id ?? '', scoreCiphertext: 'sealed', scoreDrandRound: 1 });
    const someone = await connection.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, 'test-ali@example.com'));
    await connection.db.insert(picks).values({
      userId: someone[0]?.id ?? '',
      matchId: open?.id ?? '',
      scoreCiphertext: 'sealed',
      scoreDrandRound: 1,
    });
    const lockedBefore = await connection.db
      .select({ id: picks.id })
      .from(picks)
      .where(eq(picks.userId, userId));

    expect(await clearOpenPicks(connection.db, me.email)).toBe(1);

    const left = await connection.db
      .select({ id: picks.id })
      .from(picks)
      .where(eq(picks.userId, userId));
    expect(left).toHaveLength(lockedBefore.length - 1);
    const others = await connection.db
      .select({ id: picks.id })
      .from(picks)
      .where(and(eq(picks.matchId, open?.id ?? ''), eq(picks.userId, someone[0]?.id ?? '')));
    expect(others).toHaveLength(1);
  });

  it('takes the player out of the public leagues they joined, so search finds them again', async () => {
    const [mine] = await connection.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, me.email));
    const userId = mine?.id ?? '';
    const search = () =>
      searchPublicPools(connection.db, { userId, query: '', today: '2026-12-21' });
    const [first] = await search();
    await joinPublicPool(connection.db, { poolId: first?.poolId ?? '', userId, now });
    expect(await search()).toHaveLength(TEST_PUBLIC_LEAGUES.length - 1);

    expect(await leavePublicLeagues(connection.db, me.email)).toBe(1);

    expect(await search()).toHaveLength(TEST_PUBLIC_LEAGUES.length);
    // Your own leagues stay as they were.
    const score = await membersOf(await leagueId(TEST_LEAGUE_NAMES.score));
    expect(score.find((member) => member.email === me.email)?.role).toBe('admin');
  });

  it('leaves one imported player in the score league, by the name given', async () => {
    const imported = async () =>
      (await membersOf(await leagueId(TEST_LEAGUE_NAMES.score)))
        .filter((member) => member.email === null)
        .map((member) => member.placeholder);

    await setImportedPlayer(connection.db, { name: 'Dan (old sheet)', now });
    expect(await imported()).toEqual(['Dan (old sheet)']);

    // Again, as after a demo renamed them.
    await setImportedPlayer(connection.db, { name: 'Dan', now });
    expect(await imported()).toEqual(['Dan']);
  });

  it('has the score league show a player going up and one going down, without changing yours', async () => {
    const poolId = await leagueId(TEST_LEAGUE_NAMES.score);
    const latest = connection.db
      .select({ id: rounds.id })
      .from(rounds)
      .where(eq(rounds.number, 12));
    const latestMatches = connection.db
      .select({ id: matches.id })
      .from(matches)
      .where(inArray(matches.roundId, latest));
    // Nobody scores in the latest round, so everyone stays in place.
    await connection.db
      .update(picks)
      .set({ homeGoals: 0, awayGoals: 9 })
      .where(inArray(picks.matchId, latestMatches));
    const moves = async () => {
      const scoring = await loadPoolScoring(connection.db, poolId);
      if (!scoring) throw new Error('no table');
      const rows = computeStandings(scoring);
      const [before, after] = scoring.rounds.slice(-2);
      return rows
        .filter((row) => row.roundId === after?.id)
        .map((row) => {
          const previous = rows.find(
            (r) => r.roundId === before?.id && r.membershipId === row.membershipId,
          );
          return (previous?.rank ?? row.rank) - row.rank;
        });
    };
    expect((await moves()).every((move) => move === 0)).toBe(true);
    const myPicks = async () =>
      connection.db
        .select({ matchId: picks.matchId, home: picks.homeGoals, away: picks.awayGoals })
        .from(picks)
        .innerJoin(users, eq(users.id, picks.userId))
        .where(eq(users.email, me.email))
        .orderBy(picks.matchId);
    const mine = await myPicks();

    expect(await showTableMoves(connection.db)).toBe(true);

    const moved = await moves();
    expect(Math.max(...moved)).toBeGreaterThan(0);
    expect(Math.min(...moved)).toBeLessThan(0);
    expect(await myPicks()).toEqual(mine);
    // Again: the table already shows both, so nothing changes.
    expect(await showTableMoves(connection.db)).toBe(true);
    expect(await moves()).toEqual(moved);
  });

  it('gives only the score league its own logo', async () => {
    const png = new Uint8Array([1, 2, 3]);

    await saveTestLeagueLogo(connection.db, { email: me.email, png, now });

    const score = await findPoolLogo(connection.db, await leagueId(TEST_LEAGUE_NAMES.score));
    expect(score?.image).toEqual(png);
    const homeAway = await leagueId(TEST_LEAGUE_NAMES.homeAway);
    expect(await findPoolLogo(connection.db, homeAway)).toBeNull();
  });
});
