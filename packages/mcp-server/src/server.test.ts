import { schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { handleMcpRequest } from './http.ts';
import { createKickoffMcpServer } from './server.ts';

import type { DatabaseConnection } from '@kickoff/db';

const at = (iso: string) => new Date(iso);
const now = () => at('2026-08-27T12:00:00Z');

describe('Kickoff Club MCP server', () => {
  let connection: DatabaseConnection;
  let client: Client;
  let ids: { pool: string; scorePool: string; otherPool: string; ana: string };
  const reads: { tool: string; poolId?: string }[] = [];

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const make = fixtures(db);

    // Matchweek 1 is played and revealed; Matchweek 2 is open and Ana has sealed one pick.
    const first = await make.round(1);
    const [second] = await db
      .insert(schema.rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('inserted');
    const ana = await make.user('Ana');
    const ben = await make.user('Ben');
    const pool = await make.pool(first.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id });
    const played = await make.match({
      roundId: first.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
      homeTeamId: (await make.team({ name: 'Arsenal' })).id,
      awayTeamId: (await make.team({ name: 'Chelsea' })).id,
    });
    await db.insert(schema.results).values({ matchId: played.id, homeScore: 2, awayScore: 1 });
    const open = await make.match({
      roundId: second.id,
      kickoffAt: at('2026-08-29T14:00:00Z'),
      homeTeamId: (await make.team({ name: 'Everton' })).id,
      awayTeamId: (await make.team({ name: 'Fulham' })).id,
    });
    // Each pick has a tap and a score (#467). Ana typed the exact score, Ben a draw.
    const revealedAt = at('2026-08-22T14:01:00Z');
    const sealed = {
      sideCiphertext: 'sealed',
      sideDrandRound: 1,
      scoreCiphertext: 'sealed',
      scoreDrandRound: 1,
    };
    await db.insert(schema.picks).values([
      {
        userId: ana.id,
        matchId: played.id,
        side: 'home',
        sideRevealedAt: revealedAt,
        homeGoals: 2,
        awayGoals: 1,
        scoreRevealedAt: revealedAt,
      },
      {
        userId: ben.id,
        matchId: played.id,
        side: 'away',
        sideRevealedAt: revealedAt,
        homeGoals: 1,
        awayGoals: 1,
        scoreRevealedAt: revealedAt,
      },
      { userId: ana.id, matchId: open.id, ...sealed },
      { userId: ben.id, matchId: open.id, ...sealed },
    ]);
    const standing = { poolId: pool.id, roundId: first.id, wrong: 0, missed: 0 };
    await db.insert(schema.roundStandings).values([
      { ...standing, membershipId: anaIn.id, roundPoints: 1, correct: 1, totalPoints: 1, rank: 1 },
      { ...standing, membershipId: benIn.id, roundPoints: 0, correct: 0, totalPoints: 0, rank: 2 },
    ]);
    // A score league, with both of them in it.
    const [scorePool] = await db
      .insert(schema.pools)
      .values({
        seasonId: first.seasonId,
        name: 'Score league',
        inviteCode: 'score',
        createdBy: ana.id,
      })
      .returning();
    if (!scorePool) throw new Error('inserted');
    await db.insert(schema.poolRules).values({ poolId: scorePool.id, pickStyle: 'score' });
    const anaScores = await make.membership({
      poolId: scorePool.id,
      userId: ana.id,
      role: 'admin',
    });
    const benScores = await make.membership({ poolId: scorePool.id, userId: ben.id });
    const scored = { poolId: scorePool.id, roundId: first.id, missed: 0 };
    await db.insert(schema.roundStandings).values([
      {
        ...scored,
        membershipId: anaScores.id,
        roundPoints: 3,
        correct: 1,
        exact: 1,
        wrong: 0,
        totalPoints: 3,
        rank: 1,
      },
      {
        ...scored,
        membershipId: benScores.id,
        roundPoints: 0,
        correct: 0,
        exact: 0,
        wrong: 1,
        totalPoints: 0,
        rank: 2,
      },
    ]);
    // A pool Ana is not in.
    const otherPool = await make.pool(first.seasonId, ben.id);
    await make.membership({ poolId: otherPool.id, userId: ben.id });

    ids = { pool: pool.id, scorePool: scorePool.id, otherPool: otherPool.id, ana: ana.id };
    const server = createKickoffMcpServer({
      db,
      userId: ana.id,
      now,
      onRead: (read) => {
        reads.push(read);
        return Promise.resolve();
      },
    });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    client = new Client({ name: 'test', version: '1.0.0' });
    await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  });

  afterAll(async () => {
    await client.close();
    await connection.close();
  });

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const [content] = result.content as { type: string; text: string }[];
    return { isError: result.isError === true, text: content?.text ?? '' };
  };
  const read = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await call(name, args);
    expect(result.isError).toBe(false);
    return JSON.parse(result.text) as unknown;
  };

  it('offers six tools, all read-only', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'everyones_picks',
      'fixtures',
      'my_picks',
      'my_pools',
      'pool_rules',
      'standings',
    ]);
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it('lists only the leagues you are in', async () => {
    expect(await read('my_pools')).toEqual([
      { poolId: ids.pool, name: 'Friday Five-a-side', role: 'admin', roundLabel: 'Matchweek' },
      { poolId: ids.scorePool, name: 'Score league', role: 'admin', roundLabel: 'Matchweek' },
    ]);
  });

  it('shows the round to pick now, and a past round with its score', async () => {
    expect(await read('fixtures', { poolId: ids.pool })).toMatchObject({
      round: 'Matchweek 2',
      matches: [{ home: 'Everton', away: 'Fulham', status: 'scheduled', score: null }],
    });
    expect(await read('fixtures', { poolId: ids.pool, round: 1 })).toMatchObject({
      matches: [{ home: 'Arsenal', away: 'Chelsea', score: '2-1' }],
    });
  });

  it('shows your own tap and score, each only once revealed (#472)', async () => {
    expect(await read('my_picks', { poolId: ids.pool })).toMatchObject({
      picks: [
        { match: 'Everton v Fulham', tapPicked: true, tap: null, scorePicked: true, score: null },
      ],
    });
    expect(await read('my_picks', { poolId: ids.pool, round: 1 })).toMatchObject({
      picks: [
        {
          match: 'Arsenal v Chelsea',
          tapPicked: true,
          tap: 'home',
          scorePicked: true,
          score: '2-1',
        },
      ],
    });
    expect(await read('my_picks', { poolId: ids.scorePool })).toMatchObject({
      note: expect.stringContaining('reads only the score') as unknown,
    });
  });

  it('shows everyone’s picks once the round is revealed', async () => {
    expect(await read('everyones_picks', { poolId: ids.pool, round: 1 })).toEqual({
      pool: 'Friday Five-a-side',
      round: 'Matchweek 1',
      revealed: true,
      note: 'Each pick is the Home or Away tap.',
      totalPlayers: 2,
      page: 1,
      pages: 1,
      matches: [
        {
          match: 'Arsenal v Chelsea',
          picks: expect.arrayContaining([
            { name: 'Ana', you: true, side: 'home' },
            { name: 'Ben', you: false, side: 'away' },
          ]) as unknown,
        },
      ],
    });
  });

  it('shows scores and points in a score league (#472)', async () => {
    expect(await read('everyones_picks', { poolId: ids.scorePool, round: 1 })).toMatchObject({
      revealed: true,
      matches: [
        {
          match: 'Arsenal v Chelsea',
          picks: expect.arrayContaining([
            { name: 'Ana', you: true, score: '2-1', points: 3 },
            { name: 'Ben', you: false, score: '1-1', points: 0 },
          ]) as unknown,
        },
      ],
    });
  });

  it('keeps other players’ picks hidden before the reveal', async () => {
    expect(await read('everyones_picks', { poolId: ids.pool, round: 2 })).toMatchObject({
      revealed: false,
      matches: [],
    });
    const answers = await Promise.all(
      ['my_picks', 'fixtures', 'standings'].map((name) =>
        call(name, { poolId: ids.pool, round: 1 }),
      ),
    );
    // Ben picked away and 1-1 for the only played match; only everyones_picks says so.
    for (const { text } of answers) {
      expect(text).not.toMatch(/:\s*"away"/);
      expect(text).not.toContain('1-1');
    }
  });

  it('shows the table after the latest scored round, marking you', async () => {
    expect(await read('standings', { poolId: ids.pool })).toEqual({
      pool: 'Friday Five-a-side',
      afterRound: 'Matchweek 1',
      totalPlayers: 2,
      page: 1,
      pages: 1,
      yourPlace: { rank: 1, points: 1 },
      table: [
        {
          rank: 1,
          name: 'Ana',
          you: true,
          points: 1,
          roundPoints: 1,
          correct: 1,
          wrong: 0,
          missed: 0,
        },
        {
          rank: 2,
          name: 'Ben',
          you: false,
          points: 0,
          roundPoints: 0,
          correct: 0,
          wrong: 0,
          missed: 0,
        },
      ],
    });
  });

  it('adds the Exact and Result columns in a score league (#472)', async () => {
    expect(await read('standings', { poolId: ids.scorePool })).toMatchObject({
      table: [
        { name: 'Ana', points: 3, exactScores: 1, rightResults: 0 },
        { name: 'Ben', points: 0, exactScores: 0, rightResults: 0 },
      ],
    });
  });

  it('reads the table a page at a time (#449)', async () => {
    expect(await read('standings', { poolId: ids.pool, limit: 1, page: 2 })).toMatchObject({
      totalPlayers: 2,
      page: 2,
      pages: 2,
      table: [{ rank: 2, name: 'Ben', you: false }],
    });
    expect(await call('standings', { poolId: ids.pool, limit: 101 })).toMatchObject({
      isError: true,
    });
  });

  it('explains the league’s rules', async () => {
    expect(await read('pool_rules', { poolId: ids.pool })).toMatchObject({
      competition: 'Test League 2026/27',
      picks: 'Home or Away; a draw counts for away',
      pointsPerCorrectPick: 1,
      pointsForMissedPick: 0,
      seasonStart: 'Whole season',
    });
  });

  it('gives a score league’s fixed 3, 1 and 0', async () => {
    expect(await read('pool_rules', { poolId: ids.scorePool })).toMatchObject({
      picks: 'The score of each match',
      pointsForExactScore: 3,
      pointsForRightResult: 1,
      pointsForMissedPick: 0,
    });
  });

  it('refuses leagues you are not in, and rounds that don’t exist', async () => {
    for (const name of ['fixtures', 'my_picks', 'standings', 'pool_rules']) {
      const result = await call(name, { poolId: ids.otherPool });
      expect(result).toEqual({
        isError: true,
        text: 'You are not in a league with that id. Use my_pools to list yours.',
      });
    }
    expect(await call('fixtures', { poolId: ids.pool, round: 9 })).toEqual({
      isError: true,
      text: 'There is no Matchweek 9.',
    });
  });

  it('reports each read it answered, and none it refused (#48)', async () => {
    reads.length = 0;
    await read('my_pools');
    await read('standings', { poolId: ids.pool });
    expect((await call('my_picks', { poolId: ids.otherPool })).isError).toBe(true);
    expect(reads).toEqual([
      { tool: 'my_pools', poolId: undefined },
      { tool: 'standings', poolId: ids.pool },
    ]);
  });

  it('checks its inputs', async () => {
    const result = await call('fixtures', { poolId: 'not-an-id' });
    expect(result.isError).toBe(true);
  });

  const post = (body: unknown, contentType = 'application/json') =>
    handleMcpRequest(
      new Request('http://localhost/api/mcp', {
        method: 'POST',
        headers: { 'content-type': contentType, accept: 'application/json, text/event-stream' },
        body: JSON.stringify(body),
      }),
      { db: connection.db, userId: ids.ana, now },
    );

  it('answers over HTTP for a signed-in person', async () => {
    const response = await post({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'my_pools', arguments: {} },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { result: { content: { text: string }[] } };
    expect(body.result.content[0]?.text).toContain(ids.pool);
  });

  it('turns away bodies a plain form could send, so other sites can’t use the cookie', async () => {
    const response = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, 'text/plain');
    expect(response.status).toBe(415);
  });
});
