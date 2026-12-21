import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  addPlayersToCompetitionLeagues,
  COMPETITION_LEAGUE_RULES,
  isCompetitionName,
  makeCompetitionLeagues,
} from './competition-leagues.ts';
import { createPool } from './create-pool.ts';
import { findPoolInvite, isPoolInviteCode } from './invites.ts';
import { findInviteCode, requestToJoin } from './join-requests.ts';
import { leavePool } from './manage-members.ts';
import { findNextSeason, startNextSeason } from './next-season.ts';
import { loadPoolScoring } from './standings.ts';
import { completeOnboarding } from './users.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-10T12:00:00Z');

describe('competition league queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /**
   * A competition with a short name and a season running now, with one match in round 1. Each
   * test gets its own short name, because short names are unique.
   */
  const competition = async (shortName: string) => {
    const round = await make.round(1);
    const [season] = await connection.db
      .select({ competitionId: seasons.competitionId })
      .from(seasons)
      .where(eq(seasons.id, round.seasonId));
    if (!season) throw new Error('season not found');
    await connection.db
      .update(competitions)
      .set({ shortName, name: `${shortName} League` })
      .where(eq(competitions.id, season.competitionId));
    const match = await make.match({ roundId: round.id, kickoffAt: at('2026-12-12T15:00:00Z') });
    return { round, competitionId: season.competitionId, match };
  };

  const leagueOf = async (seasonId: string) => {
    const [pool] = await connection.db
      .select()
      .from(pools)
      .where(eq(pools.seasonId, seasonId))
      .then((rows) => rows.filter((row) => row.kind === 'competition'));
    if (!pool) throw new Error('no competition league');
    return pool;
  };

  /** A player who finished the welcome step, so they are in every competition league. */
  const onboarded = async () => {
    const user = await make.user();
    await completeOnboarding(connection.db, {
      userId: user.id,
      name: user.name,
      timeZone: 'Europe/London',
      now,
    });
    return user;
  };

  const membersOf = (poolId: string) =>
    connection.db
      .select({ userId: memberships.userId, role: memberships.role, status: memberships.status })
      .from(memberships)
      .where(eq(memberships.poolId, poolId));

  /** Plays and locks every round of the season, so it is over. */
  const finishSeason = async (seasonId: string, matchId: string) => {
    await connection.db
      .update(rounds)
      .set({ lockedAt: at('2026-12-12T15:00:00Z') })
      .where(eq(rounds.seasonId, seasonId));
    await connection.db.update(matches).set({ status: 'finished' }).where(eq(matches.id, matchId));
  };

  it('makes one league per season, named for everyone (#493), with no admin', async () => {
    const { round } = await competition('AAA');

    const made = await makeCompetitionLeagues(connection.db, now);
    expect(made).toContainEqual(
      expect.objectContaining({ name: 'Everyone’s AAA', seasonName: '2026/27' }),
    );

    const league = await leagueOf(round.seasonId);
    expect(league).toMatchObject({ name: 'Everyone’s AAA', kind: 'competition', createdBy: null });
    const [rules] = await connection.db
      .select()
      .from(poolRules)
      .where(eq(poolRules.poolId, league.id));
    expect(rules).toMatchObject({ ...COMPETITION_LEAGUE_RULES, startsFromRoundId: null });
    const members = await connection.db
      .select()
      .from(memberships)
      .where(eq(memberships.poolId, league.id));
    expect(members).toEqual([]);
  });

  it('changes nothing when run again', async () => {
    const { round } = await competition('BBB');
    await makeCompetitionLeagues(connection.db, now);
    const first = await leagueOf(round.seasonId);

    const again = await makeCompetitionLeagues(connection.db, now);
    expect(again.map((league) => league.name)).not.toContain('Everyone’s BBB');
    expect((await leagueOf(round.seasonId)).id).toBe(first.id);
  });

  it('makes next season’s league too, and skips seasons that ended', async () => {
    const { round, competitionId } = await competition('CCC');
    const [next, past] = await connection.db
      .insert(seasons)
      .values([
        { competitionId, name: '2027/28', startsOn: '2027-08-14', endsOn: '2028-05-21' },
        { competitionId, name: '2025/26', startsOn: '2025-08-16', endsOn: '2026-05-24' },
      ])
      .returning();
    if (!next || !past) throw new Error('seasons not created');

    const made = await makeCompetitionLeagues(connection.db, now);

    const mine = made.filter((league) => league.name === 'Everyone’s CCC').map((l) => l.seasonName);
    expect(mine.sort()).toEqual(['2026/27', '2027/28']);
    expect((await leagueOf(next.id)).id).not.toBe((await leagueOf(round.seasonId)).id);
    await expect(leagueOf(past.id)).rejects.toThrow();
  });

  it('makes no league for a competition with no short name', async () => {
    const round = await make.round(1);

    await makeCompetitionLeagues(connection.db, now);

    await expect(leagueOf(round.seasonId)).rejects.toThrow();
  });

  it('can’t make a second competition league for a season, or one with a creator', async () => {
    const { round } = await competition('DDD');
    await makeCompetitionLeagues(connection.db, now);
    const owner = await make.user();

    await expect(
      connection.db.insert(pools).values({
        seasonId: round.seasonId,
        name: 'DDD',
        kind: 'competition',
        inviteCode: 'ddd-2',
      }),
    ).rejects.toThrow();
    await expect(
      connection.db.insert(pools).values({
        seasonId: round.seasonId,
        name: 'Mine',
        kind: 'competition',
        inviteCode: 'ddd-3',
        createdBy: owner.id,
      }),
    ).rejects.toThrow();
  });

  it('knows a competition’s name and short name, ignoring case and spaces at the ends', async () => {
    await competition('EEE');

    expect(await isCompetitionName(connection.db, 'EEE')).toBe(true);
    expect(await isCompetitionName(connection.db, '  eee ')).toBe(true);
    expect(await isCompetitionName(connection.db, 'eee league')).toBe(true);
    expect(await isCompetitionName(connection.db, 'EEE fans')).toBe(false);
    expect(await isCompetitionName(connection.db, '   ')).toBe(false);
  });

  it('knows the name of a league that everyone is in, with either apostrophe (#493)', async () => {
    const { round } = await competition('EEF');
    await makeCompetitionLeagues(connection.db, now);
    await connection.db
      .update(pools)
      .set({ name: 'Everyone’s EEF · Second Half' })
      .where(and(eq(pools.seasonId, round.seasonId), eq(pools.kind, 'competition')));

    expect(await isCompetitionName(connection.db, 'Everyone’s EEF · Second Half')).toBe(true);
    expect(await isCompetitionName(connection.db, " everyone's eef · second half ")).toBe(true);
    expect(await isCompetitionName(connection.db, 'Everyone’s EEF')).toBe(false);
  });

  it('won’t create a league with a competition’s name', async () => {
    const { round } = await competition('FFF');
    const admin = await make.user();
    const create = (name: string) =>
      createPool(connection.db, {
        seasonId: round.seasonId,
        name,
        startFrom: 'season',
        adminId: admin.id,
        now,
      });

    expect(await create(' fff ')).toEqual({ status: 'name-taken' });
    expect(await create('FFF League')).toEqual({ status: 'name-taken' });
    expect(await create('FFF Friends')).toMatchObject({ status: 'created' });
  });

  it('puts every player who finished the welcome step in a league it makes (#471)', async () => {
    const before = await onboarded();
    const newcomer = await make.user();
    const { round } = await competition('GGG');

    await makeCompetitionLeagues(connection.db, now);

    const members = await membersOf((await leagueOf(round.seasonId)).id);
    expect(members).toContainEqual({ userId: before.id, role: 'player', status: 'active' });
    expect(members.map((m) => m.userId)).not.toContain(newcomer.id);
  });

  it('joins a player to every open league when they finish the welcome step (#471)', async () => {
    const { round } = await competition('HHH');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);

    const player = await onboarded();
    await completeOnboarding(connection.db, {
      userId: player.id,
      name: 'Again',
      timeZone: 'Europe/London',
      now,
    });

    expect((await membersOf(league.id)).filter((m) => m.userId === player.id)).toEqual([
      { userId: player.id, role: 'player', status: 'active' },
    ]);
  });

  it('adds players who are not in yet once, and skips a season that is over', async () => {
    const open = await competition('III');
    const over = await competition('III2');
    await makeCompetitionLeagues(connection.db, now);
    await finishSeason(over.round.seasonId, over.match.id);
    const late = await make.user();
    await connection.db.update(users).set({ onboardedAt: now }).where(eq(users.id, late.id));

    expect(await addPlayersToCompetitionLeagues(connection.db, { now })).toBeGreaterThan(0);
    expect(await addPlayersToCompetitionLeagues(connection.db, { now })).toBe(0);

    const inOpen = await membersOf((await leagueOf(open.round.seasonId)).id);
    expect(inOpen.map((m) => m.userId)).toContain(late.id);
    const inOver = await membersOf((await leagueOf(over.round.seasonId)).id);
    expect(inOver.map((m) => m.userId)).not.toContain(late.id);
  });

  it('can’t be left until its season ends', async () => {
    const { round, match } = await competition('III3');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const player = await onboarded();
    const outsider = await make.user();

    const leave = (userId: string) => leavePool(connection.db, { poolId: league.id, userId, now });
    expect(await leave(player.id)).toBe('competition');
    expect(await leave(outsider.id)).toBe('not-member');

    await finishSeason(round.seasonId, match.id);
    expect(await leave(player.id)).toBe('left');
  });

  it('keeps an invite code that can’t be used or shown', async () => {
    const { round } = await competition('JJJ');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const player = await make.user();

    expect(league.inviteCode).not.toBe('');
    expect(await findPoolInvite(connection.db, league.inviteCode)).toBeNull();
    expect(await isPoolInviteCode(connection.db, league.id, league.inviteCode)).toBe(false);
    expect(await findInviteCode(connection.db, league.id)).toBeUndefined();
    expect(
      await requestToJoin(connection.db, { inviteCode: league.inviteCode, userId: player.id, now }),
    ).toEqual({ status: 'not-found' });
  });

  it('is not carried into next season by the next-season flow', async () => {
    const { round, competitionId, match } = await competition('KKK');
    await connection.db
      .insert(seasons)
      .values({ competitionId, name: '2027/28', startsOn: '2027-08-14', endsOn: '2028-05-21' });
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const player = await onboarded();
    await finishSeason(round.seasonId, match.id);

    expect(await findNextSeason(connection.db, league.id, '2026-12-10')).toBeUndefined();
    expect(
      await startNextSeason(connection.db, { poolId: league.id, adminId: player.id, now }),
    ).toEqual({ status: 'not-admin' });
  });

  it('leaves players with no score this season out of the table (#471)', async () => {
    const { round, match } = await competition('LLL');
    const [picker, tapper] = [await onboarded(), await onboarded()];
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    await connection.db.insert(picks).values({
      userId: tapper.id,
      matchId: match.id,
      side: 'home',
      sideRevealedAt: at('2026-12-12T15:00:00Z'),
    });
    await connection.db
      .update(rounds)
      .set({ lockedAt: at('2026-12-12T15:00:00Z') })
      .where(eq(rounds.id, round.id));
    await connection.db.insert(picks).values({
      userId: picker.id,
      matchId: match.id,
      homeGoals: 1,
      awayGoals: 1,
      scoreRevealedAt: at('2026-12-12T15:00:00Z'),
    });

    const scoring = await loadPoolScoring(connection.db, league.id);
    const [pickerRow] = await connection.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, picker.id), eq(memberships.poolId, league.id)));
    expect(scoring?.players).toEqual([pickerRow?.id]);
  });
});
