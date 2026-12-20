import { schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ToolError } from '../loop.ts';
import { NotPoolAdminError } from './pool.ts';
import { createPoolReadTools } from './read.ts';

import type { AgentTool } from '../loop.ts';
import type { DatabaseConnection } from '@kickoff/db';

const at = (iso: string) => new Date(iso);
const now = () => at('2026-08-27T12:00:00Z');

describe('createPoolReadTools (#375)', () => {
  let connection: DatabaseConnection;
  let ids: { pool: string; otherPool: string; ana: string; ben: string; cleo: string };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const make = fixtures(db);

    // Matchweek 1 is played and revealed.
    const first = await make.round(1);
    const ana = await make.user('Ana');
    const ben = await make.user('Ben');
    const cleo = await make.user('Cleo');
    const pool = await make.pool(first.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id });
    await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
    await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const played = await make.match({
      roundId: first.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
      homeTeamId: (await make.team({ name: 'Arsenal' })).id,
      awayTeamId: (await make.team({ name: 'Chelsea' })).id,
    });
    await db.insert(schema.results).values({ matchId: played.id, homeScore: 2, awayScore: 1 });
    const revealedAt = at('2026-08-22T14:01:00Z');
    await db.insert(schema.picks).values([
      { userId: ana.id, matchId: played.id, side: 'home', sideRevealedAt: revealedAt },
      { userId: ben.id, matchId: played.id, side: 'away', sideRevealedAt: revealedAt },
    ]);
    const standing = { poolId: pool.id, roundId: first.id, wrong: 0, missed: 0 };
    await db.insert(schema.roundStandings).values([
      { ...standing, membershipId: anaIn.id, roundPoints: 1, correct: 1, totalPoints: 1, rank: 1 },
      { ...standing, membershipId: benIn.id, roundPoints: 0, correct: 0, totalPoints: 0, rank: 2 },
    ]);
    // A pool where Ana is the only admin, and Ben's own pool.
    const otherPool = await make.pool(first.seasonId, ben.id);
    await make.membership({ poolId: otherPool.id, userId: ben.id, role: 'admin' });

    ids = { pool: pool.id, otherPool: otherPool.id, ana: ana.id, ben: ben.id, cleo: cleo.id };
  });

  afterAll(async () => {
    await connection.close();
  });

  const toolsFor = (userId: string, poolId = ids.pool) =>
    createPoolReadTools({ db: connection.db, userId, poolId, now });

  const call = async (tools: AgentTool[], name: string, input: unknown = {}) => {
    const tool = tools.find((entry) => entry.name === name);
    if (!tool) throw new Error(`No ${name} tool.`);
    return JSON.parse(await tool.run(input)) as unknown;
  };

  it('gives the admin five read tools, none of which takes a league id', async () => {
    const tools = await toolsFor(ids.ana);

    expect(tools.map((tool) => tool.name)).toEqual([
      'pool_rules',
      'fixtures',
      'standings',
      'everyones_picks',
      'members',
    ]);
    for (const tool of tools) expect(JSON.stringify(tool.inputSchema)).not.toContain('pool');
  });

  it('lets a co-admin use them too', async () => {
    await expect(toolsFor(ids.cleo)).resolves.toHaveLength(5);
  });

  it('refuses a player, and an admin of another league', async () => {
    await expect(toolsFor(ids.ben)).rejects.toBeInstanceOf(NotPoolAdminError);
    await expect(toolsFor(ids.ana, ids.otherPool)).rejects.toBeInstanceOf(NotPoolAdminError);
  });

  it('reads the table and the revealed picks of a round', async () => {
    const tools = await toolsFor(ids.ana);

    expect(await call(tools, 'standings')).toMatchObject({
      table: [
        { rank: 1, name: 'Ana', points: 1 },
        { rank: 2, name: 'Ben', points: 0 },
      ],
    });
    expect(await call(tools, 'everyones_picks', { round: 1 })).toMatchObject({
      revealed: true,
      matches: [
        {
          match: 'Arsenal v Chelsea',
          picks: [
            { name: 'Ana', side: 'home' },
            { name: 'Ben', side: 'away' },
          ],
        },
      ],
    });
  });

  it('lists members by name, with no emails or ids', async () => {
    const members = await call(await toolsFor(ids.ana), 'members');

    expect(members).toEqual([
      { name: 'Ana', role: 'admin', left: false, imported: false, points: 1 },
      { name: 'Ben', role: 'player', left: false, imported: false, points: 0 },
      { name: 'Cleo', role: 'co_admin', left: false, imported: false, points: 0 },
      { name: 'Dev', role: 'player', left: false, imported: true, points: 0 },
    ]);
  });

  it('tells the model when a round does not exist, so it can try another', async () => {
    const tools = await toolsFor(ids.ana);

    await expect(call(tools, 'fixtures', { round: 7 })).rejects.toBeInstanceOf(ToolError);
    await expect(call(tools, 'fixtures', { round: 0 })).rejects.toThrow('That input is not valid.');
  });
});
