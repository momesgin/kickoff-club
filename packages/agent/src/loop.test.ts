import { describe, expect, it, vi } from 'vitest';

import { createScriptedModel } from './adapters/scripted.ts';
import { runAgent, ToolError } from './loop.ts';

import type { ScriptedTurn } from './adapters/scripted.ts';
import type { AgentEvent, AgentOptions, AgentTool } from './loop.ts';
import type { Message } from './model.ts';

const ask: Message = { role: 'user', content: [{ type: 'text', text: 'Who is 1st?' }] };

const standings: AgentTool = {
  name: 'standings',
  description: 'The league table.',
  inputSchema: { type: 'object', properties: {} },
  run: () => Promise.resolve('1. Sara 42 pts'),
};

const run = async (turns: ScriptedTurn[], options: Partial<AgentOptions> = {}) => {
  const model = createScriptedModel(turns);
  const events: AgentEvent[] = [];
  for await (const event of runAgent({
    model,
    system: 'You help a league admin.',
    tools: [standings],
    messages: [ask],
    maxTurns: 5,
    maxOutputTokens: 1024,
    ...options,
  })) {
    events.push(event);
  }
  const done = events.at(-1);
  if (done?.type !== 'done') throw new Error('The loop did not finish.');
  return { model, events, done };
};

describe('runAgent (#373)', () => {
  it('stops when the model answers without tools', async () => {
    const { model, events, done } = await run([{ text: 'Sara is 1st.' }]);

    expect(events.filter((event) => event.type === 'text').map((event) => event.text)).toEqual([
      'Sara ',
      'is ',
      '1st.',
    ]);
    expect(done.reason).toBe('answered');
    expect(model.requests).toHaveLength(1);
    expect(done.messages).toEqual([
      ask,
      { role: 'assistant', content: [{ type: 'text', text: 'Sara is 1st.' }] },
    ]);
  });

  it('runs the tools asked for and sends their results back', async () => {
    const { model, events, done } = await run([
      { text: 'Checking.', toolCalls: [{ id: 'a', name: 'standings', input: {} }] },
      { text: 'Sara is 1st.' },
    ]);

    expect(events.map((event) => event.type)).toEqual([
      'text',
      'tool_call',
      'tool_result',
      'text',
      'text',
      'text',
      'done',
    ]);
    expect(model.requests[1]?.messages.slice(1)).toEqual([
      {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Checking.' },
          { type: 'tool_call', id: 'a', name: 'standings', input: {} },
        ],
      },
      {
        role: 'user',
        content: [{ type: 'tool_result', callId: 'a', content: '1. Sara 42 pts', isError: false }],
      },
    ]);
    expect(done).toMatchObject({
      reason: 'answered',
      usage: { inputTokens: 200, outputTokens: 40 },
    });
  });

  it('runs several calls from one reply in order, and answers them together', async () => {
    const order: string[] = [];
    const tool = (name: string): AgentTool => ({
      ...standings,
      name,
      run: (input) => {
        order.push(`${name} ${JSON.stringify(input)}`);
        return Promise.resolve(name);
      },
    });

    const { model } = await run(
      [
        {
          toolCalls: [
            { name: 'find_player', input: { name: 'Ben' } },
            { name: 'list_matchweeks', input: {} },
          ],
        },
        { text: 'Done.' },
      ],
      { tools: [tool('find_player'), tool('list_matchweeks')] },
    );

    expect(order).toEqual(['find_player {"name":"Ben"}', 'list_matchweeks {}']);
    expect(model.requests[1]?.messages.at(-1)?.content).toEqual([
      { type: 'tool_result', callId: 'call_1_1', content: 'find_player', isError: false },
      { type: 'tool_result', callId: 'call_1_2', content: 'list_matchweeks', isError: false },
    ]);
  });

  it('tells the model about a tool that does not exist', async () => {
    const { events } = await run([
      { toolCalls: [{ name: 'delete_pool', input: {} }] },
      { text: 'I can’t do that.' },
    ]);

    expect(events).toContainEqual({
      type: 'tool_result',
      callId: 'call_1_1',
      name: 'delete_pool',
      content: 'There is no tool called delete_pool.',
      isError: true,
    });
  });

  it('passes a ToolError’s message to the model, so it can try again', async () => {
    const findPlayer: AgentTool = {
      ...standings,
      name: 'find_player',
      run: () => Promise.reject(new ToolError('No player named Bne.')),
    };

    const { events, done } = await run(
      [
        { toolCalls: [{ name: 'find_player', input: { name: 'Bne' } }] },
        { text: 'Did you mean Ben?' },
      ],
      { tools: [findPlayer] },
    );

    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'tool_result',
        content: 'No player named Bne.',
        isError: true,
      }),
    );
    expect(done.reason).toBe('answered');
  });

  it('stops on any other tool error, because it is a bug', async () => {
    const broken: AgentTool = { ...standings, run: () => Promise.reject(new Error('db down')) };

    await expect(
      run([{ toolCalls: [{ name: 'standings', input: {} }] }], { tools: [broken] }),
    ).rejects.toThrow('db down');
  });

  it('stops at the turn limit and does not run the last turn’s tools', async () => {
    const runs = vi.fn(standings.run);
    const always: ScriptedTurn = { toolCalls: [{ name: 'standings', input: {} }] };

    const { model, done } = await run([always, always, always], {
      tools: [{ ...standings, run: runs }],
      maxTurns: 2,
    });

    expect(done.reason).toBe('turn_limit');
    expect(model.requests).toHaveLength(2);
    expect(runs).toHaveBeenCalledOnce();
    // Every call still gets a result, so the conversation can go on.
    expect(done.messages.at(-1)?.content).toEqual([
      {
        type: 'tool_result',
        callId: 'call_2_1',
        content: 'Not run: this ask reached its step limit.',
        isError: true,
      },
    ]);
  });

  it('books each call with the budget, and stops when it says no', async () => {
    const settled: number[] = [];
    let left = 1;
    const budget = {
      reserve: () => Promise.resolve(left-- > 0),
      settle: (usage: { outputTokens: number }) => {
        settled.push(usage.outputTokens);
        return Promise.resolve();
      },
    };

    const { model, done } = await run(
      [
        {
          toolCalls: [{ name: 'standings', input: {} }],
          usage: { inputTokens: 50, outputTokens: 7 },
        },
      ],
      { budget },
    );

    expect(model.requests).toHaveLength(1);
    expect(settled).toEqual([7]);
    expect(done.reason).toBe('budget');
  });

  it.each(['max_tokens', 'refusal'] as const)('stops on a %s reply', async (stopReason) => {
    const { done } = await run([{ text: 'Sara', stopReason }]);
    expect(done.reason).toBe(stopReason);
  });

  it('stops when the ask is cancelled', async () => {
    const controller = new AbortController();
    const cancelling: AgentTool = {
      ...standings,
      run: () => {
        controller.abort();
        return Promise.resolve('1. Sara');
      },
    };

    await expect(
      run([{ toolCalls: [{ name: 'standings', input: {} }] }, { text: 'Sara.' }], {
        tools: [cancelling],
        signal: controller.signal,
      }),
    ).rejects.toThrow('aborted');
  });
});
