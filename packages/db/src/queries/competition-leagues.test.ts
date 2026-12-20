import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  COMPETITION_LEAGUE_RULES,
  isCompetitionName,
  joinCompetitionLeague,
  listCompetitionLeaguesToJoin,
  makeCompetitionLeagues,
} from './competition-leagues.ts';
import { createPool } from './create-pool.ts';
import { findPoolInvite, isPoolInviteCode } from './invites.ts';
import { findInviteCode, requestToJoin } from './join-requests.ts';
import { leavePool } from './manage-members.ts';
import { findNextSeason, startNextSeason } from './next-season.ts';
import { loadPoolScoring } from './standings.ts';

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

  /** Plays and locks every round of the season, so it is over. */
  const finishSeason = async (seasonId: string, matchId: string) => {
    await connection.db
      .update(rounds)
      .set({ lockedAt: at('2026-12-12T15:00:00Z') })
      .where(eq(rounds.seasonId, seasonId));
    await connection.db.update(matches).set({ status: 'finished' }).where(eq(matches.id, matchId));
  };

  it('makes one league per season, named after the short name, with no admin', async () => {
    const { round } = await competition('AAA');

    const made = await makeCompetitionLeagues(connection.db, now);
    expect(made).toContainEqual(expect.objectContaining({ name: 'AAA', seasonName: '2026/27' }));

    const league = await leagueOf(round.seasonId);
    expect(league).toMatchObject({ name: 'AAA', kind: 'competition', createdBy: null });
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
    expect(again.map((league) => league.name)).not.toContain('BBB');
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

    const mine = made.filter((league) => league.name === 'CCC').map((l) => l.seasonName);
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

  it('won’t create a league with a competition’s name', async () => {
    const { round } = await competition('FFF');
    const admin = await make.user();
    const create = (name: string) =>
      createPool(connection.db, {
        seasonId: round.seasonId,
        name,
        pickStyle: 'home_away',
        pointsPerCorrectPick: 1,
        startFrom: 'season',
        adminId: admin.id,
        now,
      });

    expect(await create(' fff ')).toEqual({ status: 'name-taken' });
    expect(await create('FFF League')).toEqual({ status: 'name-taken' });
    expect(await create('FFF Friends')).toMatchObject({ status: 'created' });
  });

  it('joins at once, with no approval, and lists only leagues the player isn’t in', async () => {
    const { round } = await competition('GGG');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const player = await make.user();

    const before = await listCompetitionLeaguesToJoin(connection.db, player.id, now);
    expect(before).toContainEqual(
      expect.objectContaining({ poolId: league.id, poolName: 'GGG', seasonName: '2026/27' }),
    );

    const join = () =>
      joinCompetitionLeague(connection.db, { poolId: league.id, userId: player.id, now });
    expect(await join()).toBe('joined');
    expect(await join()).toBe('member');

    const [row] = await connection.db
      .select()
      .from(memberships)
      .where(eq(memberships.poolId, league.id));
    expect(row).toMatchObject({ userId: player.id, role: 'player', status: 'active' });
    const after = await listCompetitionLeaguesToJoin(connection.db, player.id, now);
    expect(after.map((l) => l.poolId)).not.toContain(league.id);
  });

  it('won’t join a private league this way', async () => {
    const round = await make.round(1);
    const admin = await make.user();
    const pool = await make.pool(round.seasonId, admin.id);

    expect(
      await joinCompetitionLeague(connection.db, { poolId: pool.id, userId: admin.id, now }),
    ).toBe('not-found');
  });

  it('can’t be joined or listed once its season is over', async () => {
    const { round, match } = await competition('HHH');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    await finishSeason(round.seasonId, match.id);
    const player = await make.user();

    expect(
      await joinCompetitionLeague(connection.db, { poolId: league.id, userId: player.id, now }),
    ).toBe('closed');
    const open = await listCompetitionLeaguesToJoin(connection.db, player.id, now);
    expect(open.map((l) => l.poolId)).not.toContain(league.id);
  });

  it('can’t be left until its season ends', async () => {
    const { round, match } = await competition('III');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const player = await make.user();
    const outsider = await make.user();
    await joinCompetitionLeague(connection.db, { poolId: league.id, userId: player.id, now });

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
    await finishSeason(round.seasonId, match.id);
    const player = await make.user();
    await joinCompetitionLeague(connection.db, { poolId: league.id, userId: player.id, now });

    expect(await findNextSeason(connection.db, league.id, '2026-12-10')).toBeUndefined();
    expect(
      await startNextSeason(connection.db, { poolId: league.id, adminId: player.id, now }),
    ).toEqual({ status: 'not-admin' });
  });

  it('leaves players with no picks yet out of the table', async () => {
    const { round, match } = await competition('LLL');
    await makeCompetitionLeagues(connection.db, now);
    const league = await leagueOf(round.seasonId);
    const [picker, idle] = [await make.user(), await make.user()];
    for (const user of [picker, idle]) {
      await joinCompetitionLeague(connection.db, { poolId: league.id, userId: user.id, now });
    }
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
      .where(eq(memberships.userId, picker.id));
    expect(scoring?.players).toEqual([pickerRow?.id]);
  });
});
