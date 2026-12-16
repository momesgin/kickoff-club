// @vitest-environment node
import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { createAnthropicModel } from './anthropic.ts';

import type { ModelEvent, ModelRequest } from '../model.ts';

const recording = (name: string) =>
  readFile(new URL(`./recordings/${name}.sse`, import.meta.url), 'utf8');

/** A fetch that answers with a recorded stream, and keeps each request body. */
const replay = (name: string, edit: (sse: string) => string = (sse) => sse) => {
  const sent: unknown[] = [];
  const fetch: typeof globalThis.fetch = async (_url, init) => {
    sent.push(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
    return new Response(edit(await recording(name)), {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    });
  };
  return { fetch, sent };
};

/** A fetch that always answers with an error status, counting the tries. */
const failing = (status: number) => {
  let tries = 0;
  const fetch: typeof globalThis.fetch = () => {
    tries += 1;
    return Promise.resolve(
      new Response(JSON.stringify({ type: 'error', error: { type: 'x', message: 'x' } }), {
        status,
        // No wait between the SDK's own retries.
        headers: { 'content-type': 'application/json', 'retry-after-ms': '0' },
      }),
    );
  };
  return { fetch, tries: () => tries };
};

const request: ModelRequest = {
  system: 'You help a league admin.',
  messages: [
    {
      role: 'user',
      content: [
        { type: 'image', mediaType: 'image/png', data: 'iVBORw0KGgo=' },
        { type: 'text', text: 'Add Ben’s picks.' },
      ],
    },
    {
      role: 'assistant',
      content: [{ type: 'tool_call', id: 'toolu_1', name: 'find_player', input: { name: 'Ben' } }],
    },
    {
      role: 'user',
      content: [{ type: 'tool_result', callId: 'toolu_1', content: 'Not found', isError: true }],
    },
  ],
  tools: [
    {
      name: 'find_player',
      description: 'Finds a player in the league by name.',
      inputSchema: { type: 'object', properties: { name: { type: 'string' } } },
    },
  ],
  maxOutputTokens: 1024,
};

const collect = async (events: AsyncIterable<ModelEvent>) => {
  const all: ModelEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
};

describe('createAnthropicModel (#371)', () => {
  it('sends messages and tools in Claude’s shape', async () => {
    const { fetch, sent } = replay('end-turn');
    await collect(
      createAnthropicModel({ apiKey: 'test', model: 'claude-haiku-5-5', fetch }).stream(request),
    );

    expect(sent[0]).toEqual({
      model: 'claude-haiku-5-5',
      system: 'You help a league admin.',
      max_tokens: 1024,
      stream: true,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' },
            },
            { type: 'text', text: 'Add Ben’s picks.' },
          ],
        },
        {
          role: 'assistant',
          content: [
            { type: 'tool_use', id: 'toolu_1', name: 'find_player', input: { name: 'Ben' } },
          ],
        },
        {
          role: 'user',
          content: [
            { type: 'tool_result', tool_use_id: 'toolu_1', content: 'Not found', is_error: true },
          ],
        },
      ],
      tools: [
        {
          name: 'find_player',
          description: 'Finds a player in the league by name.',
          input_schema: { type: 'object', properties: { name: { type: 'string' } } },
        },
      ],
    });
  });

  it('streams text, then each tool call whole, then why it stopped', async () => {
    const { fetch } = replay('tool-calls');
    const events = await collect(
      createAnthropicModel({ apiKey: 'test', model: 'claude-haiku-5-5', fetch }).stream(request),
    );

    expect(events).toEqual([
      { type: 'text', text: "I'll find Ben " },
      { type: 'text', text: 'first.' },
      {
        type: 'tool_call',
        id: 'toolu_01T1x1fJ34qAmk2tNTrN7Up6',
        name: 'find_player',
        input: { name: 'Ben' },
      },
      {
        type: 'tool_call',
        id: 'toolu_01VxYmQfGqXa8kD2nZ4cH9rP',
        name: 'list_matchweeks',
        input: {},
      },
      { type: 'done', stopReason: 'tool_calls', usage: { inputTokens: 812, outputTokens: 64 } },
    ]);
  });

  it('ends a plain answer with stop reason end', async () => {
    const { fetch } = replay('end-turn');
    const events = await collect(
      createAnthropicModel({ apiKey: 'test', model: 'claude-haiku-5-5', fetch }).stream(request),
    );

    expect(events.at(-1)).toEqual({
      type: 'done',
      stopReason: 'end',
      usage: { inputTokens: 1204, outputTokens: 9 },
    });
  });

  it('treats a stop reason it does not know as end', async () => {
    const { fetch } = replay('end-turn', (sse) => sse.replaceAll('end_turn', 'some_new_reason'));
    const events = await collect(
      createAnthropicModel({ apiKey: 'test', model: 'claude-haiku-5-5', fetch }).stream(request),
    );

    expect(events.at(-1)).toMatchObject({ type: 'done', stopReason: 'end' });
  });

  it.each([
    [429, 'busy', 3],
    [529, 'busy', 3],
    [400, 'rejected', 1],
    [500, 'failed', 3],
  ] as const)('turns a %i into ModelError %s, after %i tries', async (status, reason, tries) => {
    const failure = failing(status);
    const model = createAnthropicModel({
      apiKey: 'test',
      model: 'claude-haiku-5-5',
      fetch: failure.fetch,
    });

    await expect(collect(model.stream(request))).rejects.toMatchObject({
      name: 'ModelError',
      reason,
    });
    expect(failure.tries()).toBe(tries);
  });
});
