import { describe, expect, it } from 'vitest';

import { createScriptedModel } from './scripted.ts';

import type { ModelEvent, ModelRequest } from '../model.ts';

const request: ModelRequest = {
  system: 'You help a league admin.',
  messages: [{ role: 'user', content: [{ type: 'text', text: 'Who is 1st?' }] }],
  tools: [],
  maxOutputTokens: 256,
};

const collect = async (events: AsyncIterable<ModelEvent>) => {
  const all: ModelEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
};

describe('createScriptedModel (#371)', () => {
  it('gives each scripted turn in order and keeps what it was sent', async () => {
    const model = createScriptedModel([
      { toolCalls: [{ name: 'standings', input: {} }] },
      { text: 'Sara is 1st.' },
    ]);

    expect(await collect(model.stream(request))).toEqual([
      { type: 'tool_call', id: 'call_1_1', name: 'standings', input: {} },
      { type: 'done', stopReason: 'tool_calls', usage: { inputTokens: 100, outputTokens: 20 } },
    ]);
    expect(await collect(model.stream(request))).toEqual([
      { type: 'text', text: 'Sara ' },
      { type: 'text', text: 'is ' },
      { type: 'text', text: '1st.' },
      { type: 'done', stopReason: 'end', usage: { inputTokens: 100, outputTokens: 20 } },
    ]);
    expect(model.requests).toEqual([request, request]);
  });

  it('fails when asked for more turns than it has', async () => {
    const model = createScriptedModel([]);
    await expect(collect(model.stream(request))).rejects.toThrow('The script has 0 turns');
  });
});
