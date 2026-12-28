// @vitest-environment node
import { listPlayerPools, schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { COMPETITION_NAME, CREATE_LIMIT, createPoolFor } from './create.ts';

import type { DatabaseConnection } from '@kickoff/db';

const now = new Date('2026-12-10T12:00:00Z');

describe('createPoolFor', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const form = (seasonId: string) => ({
    seasonId,
    name: '  Sunday Picks  ',
    description: '',
    prizeNote: 'Bragging rights',
    startFrom: 'season',
  });

  it('creates the league with the caller as admin, trimming the text', async () => {
    const round = await make.round();
    const me = await make.user();

    const result = await createPoolFor(connection.db, me.id, form(round.seasonId), now);

    expect(result.status).toBe('created');
    expect(await listPlayerPools(connection.db, me.id)).toEqual([
      expect.objectContaining({
        poolName: 'Sunday Picks',
        prizeNote: 'Bragging rights',
        role: 'admin',
      }),
    ]);
  });

  it('makes a private league unless the form asks for a public one (#527)', async () => {
    const round = await make.round();
    const me = await make.user();
    const visibilityOf = async (input: object) => {
      const result = await createPoolFor(connection.db, me.id, input, now);
      if (result.status !== 'created') throw new Error(result.status);
      const pools = await listPlayerPools(connection.db, me.id);
      return pools.find((pool) => pool.poolId === result.poolId)?.visibility;
    };

    expect(await visibilityOf(form(round.seasonId))).toBe('private');
    expect(await visibilityOf({ ...form(round.seasonId), visibility: 'public' })).toBe('public');
    expect(
      await createPoolFor(
        connection.db,
        me.id,
        { ...form(round.seasonId), visibility: 'everyone' },
        now,
      ),
    ).toMatchObject({ status: 'invalid' });
  });

  it('explains what is wrong with the form', async () => {
    const round = await make.round();
    const me = await make.user();
    const blank = { ...form(round.seasonId), name: '   ' };
    expect(await createPoolFor(connection.db, me.id, blank, now)).toEqual({
      status: 'invalid',
      reason: 'Give the league a name.',
    });
  });

  it('makes a score league whatever the form sends (#470)', async () => {
    const round = await make.round();
    const me = await make.user();
    const old = { ...form(round.seasonId), pickStyle: 'home_away', pointsPerCorrectPick: 5 };

    await createPoolFor(connection.db, me.id, old, now);

    expect(await listPlayerPools(connection.db, me.id)).toEqual([
      expect.objectContaining({ pickStyle: 'score' }),
    ]);
  });

  it('takes the whole season or a round number to start from (#661)', async () => {
    const round = await make.round();
    const me = await make.user();
    const start = (startFrom: unknown) =>
      createPoolFor(connection.db, me.id, { ...form(round.seasonId), startFrom }, now);

    expect(await start(0)).toMatchObject({ status: 'invalid' });
    expect(await start('24')).toMatchObject({ status: 'invalid' });
    // The season has no such round.
    expect(await start(24)).toEqual({ status: 'round-locked' });
  });

  it('won’t use a competition’s name or short name (#450)', async () => {
    const round = await make.round();
    await connection.db.insert(schema.competitions).values({
      slug: 'premier-league-test',
      name: 'Premier League Test',
      shortName: 'EPLT',
    });
    const me = await make.user();
    for (const name of [' eplt ', 'PREMIER LEAGUE TEST']) {
      expect(
        await createPoolFor(connection.db, me.id, { ...form(round.seasonId), name }, now),
      ).toEqual({ status: 'invalid', reason: COMPETITION_NAME });
    }
  });

  it('limits how many leagues one person creates a day', async () => {
    const round = await make.round();
    const me = await make.user();
    for (let made = 0; made < CREATE_LIMIT.limit; made += 1) {
      expect((await createPoolFor(connection.db, me.id, form(round.seasonId), now)).status).toBe(
        'created',
      );
    }
    expect(await createPoolFor(connection.db, me.id, form(round.seasonId), now)).toEqual({
      status: 'rate-limited',
    });
  });
});
