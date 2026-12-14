import type { ModelAdapter, ModelEvent, ModelRequest, StopReason, Usage } from '../model.ts';

/** One reply of a scripted model: some text, then tool calls, then why it stopped. */
export interface ScriptedTurn {
  readonly text?: string;
  readonly toolCalls?: readonly {
    readonly id?: string;
    readonly name: string;
    readonly input: unknown;
  }[];
  /** Defaults to `tool_calls` when the turn has tool calls, else `end`. */
  readonly stopReason?: StopReason;
  readonly usage?: Usage;
}

export interface ScriptedModel extends ModelAdapter {
  /** Every request the model was sent, in order, so a test can check what the loop sent. */
  readonly requests: readonly ModelRequest[];
}

/**
 * A model that gives the replies it was scripted with, in order (#371). Tests of the agent loop
 * use it in place of a real AI company, which is also a check that the loop only needs the
 * `ModelAdapter` interface.
 */
export const createScriptedModel = (turns: readonly ScriptedTurn[]): ScriptedModel => {
  const requests: ModelRequest[] = [];
  return {
    provider: 'scripted',
    model: 'scripted',
    requests,
    async *stream(request) {
      requests.push(structuredClone(request));
      const turn = turns[requests.length - 1];
      if (turn === undefined) {
        throw new Error(
          `The script has ${String(turns.length)} turns, and one more was asked for.`,
        );
      }
      const events: ModelEvent[] = [
        // Word by word, the way a real reply streams in.
        ...(turn.text?.split(/(?<= )/) ?? []).map((word) => ({
          type: 'text' as const,
          text: word,
        })),
        ...(turn.toolCalls ?? []).map((call, index) => ({
          type: 'tool_call' as const,
          id: call.id ?? `call_${String(requests.length)}_${String(index + 1)}`,
          name: call.name,
          input: call.input,
        })),
        {
          type: 'done',
          stopReason: turn.stopReason ?? (turn.toolCalls?.length ? 'tool_calls' : 'end'),
          usage: turn.usage ?? { inputTokens: 100, outputTokens: 20 },
        },
      ];
      // One event per tick, like a network stream.
      for (const event of events) {
        await Promise.resolve();
        yield event;
      }
    },
  };
};
