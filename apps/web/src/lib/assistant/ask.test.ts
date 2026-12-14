// @vitest-environment node
import { createScriptedModel } from '@kickoff/agent';
import { findMemberName, monthlyAiSpend } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ASSISTANT_LIMIT, answerAsk } from './ask.ts';

import type { AssistantEvent } from './ask.ts';
import type { ModelAdapter, ScriptedTurn } from '@kickoff/agent';
import type { DatabaseConnection } from '@kickoff/db';

const now = new Date('2026-12-14T09:00:00Z');
const caps = { perPool: 100_000_000, total: 400_000_000 };

/** A scripted model priced as the real one, so the spend caps can work out costs. */
const scripted = (turns: readonly ScriptedTurn[]) => {
  const model = createScriptedModel(turns);
  return { ...model, model: 'claude-haiku-5-5' };
};

const ask = (text: string, contentType = 'application/json') =>
  new Request('http://localhost/api/pools/x/assistant', {
    method: 'POST',
    headers: { 'content-type': contentType },
    body: JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'text', text }] }] }),
  });

const eventsOf = async (response: Response): Promise<AssistantEvent[]> =>
  (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as AssistantEvent);

describe('answerAsk', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round();
    const ana = await make.user('Ana');
    const cleo = await make.user('Cleo');
    const ben = await make.user('Ben');
    const pool = await make.pool(round.seasonId, ana.id);
    await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
    await make.membership({ poolId: pool.id, userId: ben.id });
    const dev = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
    const as = (userId: string, model: ModelAdapter, spendCaps = caps) => ({
      db: connection.db,
      userId,
      poolId: pool.id,
      model,
      caps: spendCaps,
      now: () => now,
    });
    return { pool, ana, cleo, ben, dev, as };
  };

  it('streams a pool admin’s ask, and a rename only as a proposal', async () => {
    const { pool, ana, dev, as } = await setUp();
    const model = scripted([
      {
        toolCalls: [
          { id: 'r1', name: 'rename_player', input: { player: 'Dev', newName: 'Devon' } },
        ],
      },
      { text: 'I proposed renaming Dev to Devon.' },
    ]);

    const response = await answerAsk(ask('Rename Dev to Devon'), as(ana.id, model));
    expect(response.headers.get('content-type')).toContain('application/x-ndjson');
    const events = await eventsOf(response);

    expect(events.map((event) => event.type)).toEqual([
      'tool_call',
      'proposal',
      'tool_result',
      ...Array<string>(6).fill('text'),
      'done',
    ]);
    expect(events[1]).toMatchObject({
      proposal: {
        change: { kind: 'rename_player', membershipId: dev.id, from: 'Dev', to: 'Devon' },
      },
    });
    expect(events.at(-1)).toMatchObject({ type: 'done', reason: 'answered' });
    expect(await findMemberName(connection.db, pool.id, dev.id)).toBe('Dev');
    expect(model.requests[0]?.system).toContain('Today is 2026-12-14.');
  });

  it('gives a co-admin the read tools only', async () => {
    const { cleo, as } = await setUp();
    const model = scripted([{ text: 'Hi.' }]);

    await eventsOf(await answerAsk(ask('Hi'), as(cleo.id, model)));

    const tools = model.requests[0]?.tools.map((tool) => tool.name);
    expect(tools).toContain('members');
    expect(tools).not.toContain('rename_player');
  });

  it('turns away players and people outside the pool', async () => {
    const { ben, as } = await setUp();
    const outsider = await make.user();
    const model = scripted([]);

    for (const userId of [ben.id, outsider.id]) {
      const response = await answerAsk(ask('Hi'), as(userId, model));
      expect(response.status).toBe(403);
    }
    expect(model.requests).toHaveLength(0);
  });

  it('answers 404 for a pool id that is not one, 415 for a form and 400 for a bad body', async () => {
    const { ana, as } = await setUp();
    const options = as(ana.id, scripted([]));

    expect((await answerAsk(ask('Hi'), { ...options, poolId: 'nope' })).status).toBe(404);
    expect((await answerAsk(ask('Hi', 'text/plain'), options)).status).toBe(415);
    const assistantLast = new Request('http://localhost/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'assistant', content: [{ type: 'text', text: 'Hi' }] }],
      }),
    });
    expect((await answerAsk(assistantLast, options)).status).toBe(400);
  });

  it(`allows ${String(ASSISTANT_LIMIT.limit)} asks an hour per person and pool`, async () => {
    const { ana, as } = await setUp();
    const model = scripted(Array<ScriptedTurn>(ASSISTANT_LIMIT.limit).fill({ text: 'Hi.' }));

    for (let i = 0; i < ASSISTANT_LIMIT.limit; i++) {
      await eventsOf(await answerAsk(ask('Hi'), as(ana.id, model)));
    }
    const limited = await answerAsk(ask('Hi'), as(ana.id, model));

    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('3600');
  });

  it('books each call against the pool’s spend cap, and stops at the cap', async () => {
    const { pool, ana, as } = await setUp();
    const model = scripted([{ text: 'Hi.', usage: { inputTokens: 1000, outputTokens: 100 } }]);

    await eventsOf(await answerAsk(ask('Hi'), as(ana.id, model)));
    // 1000 input tokens at 10¢ and 100 output tokens at 50¢ a million, in millionths of a cent.
    expect((await monthlyAiSpend(connection.db, pool.id, now)).pool).toBe(15_000);

    const capped = await eventsOf(
      await answerAsk(ask('Hi'), as(ana.id, model, { perPool: 20_000, total: caps.total })),
    );
    expect(capped).toEqual([expect.objectContaining({ type: 'done', reason: 'budget' })]);
    expect(model.requests).toHaveLength(1);
  });

  it('ends the stream with an error event when the model fails', async () => {
    const { ana, as } = await setUp();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const events = await eventsOf(await answerAsk(ask('Hi'), as(ana.id, scripted([]))));

    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
    expect(events).toEqual([{ type: 'error', message: 'The assistant stopped. Try again.' }]);
  });
});
