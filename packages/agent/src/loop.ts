import type {
  ContentPart,
  JsonSchema,
  Message,
  ModelAdapter,
  ModelRequest,
  StopReason,
  ToolDefinition,
  Usage,
} from './model.ts';

/** A tool the agent may call. `run` gets the model's input as is, so it checks it first. */
export interface AgentTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: JsonSchema;
  readonly run: (input: unknown, signal?: AbortSignal) => Promise<string>;
}

/**
 * A failure the model should hear about and can work around, such as "No player named Ben". Its
 * message goes back to the model. Any other error from a tool is a bug and stops the loop.
 */
export class ToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ToolError';
  }
}

/** Books spend around each model call, the way the import's spend caps do. */
export interface TurnBudget {
  /** Before a call: false stops the loop with reason `budget`, and the call is not made. */
  readonly reserve: (request: ModelRequest) => Promise<boolean>;
  /** After a call, with what it really used. */
  readonly settle: (usage: Usage) => Promise<void>;
}

export interface AgentOptions {
  readonly model: ModelAdapter;
  readonly system: string;
  readonly tools: readonly AgentTool[];
  /** The conversation so far, ending with the admin's new ask. */
  readonly messages: readonly Message[];
  /** The most model calls for this ask. */
  readonly maxTurns: number;
  /** The most output tokens for each model call. */
  readonly maxOutputTokens: number;
  readonly budget?: TurnBudget;
  readonly signal?: AbortSignal;
}

export type AgentStopReason =
  /** The model gave its answer. */
  | 'answered'
  /** The ask used all its model calls and still wanted tools. */
  | 'turn_limit'
  /** The budget said no to the next call. */
  | 'budget'
  /** One reply ran out of output tokens. */
  | 'max_tokens'
  /** The model declined the ask. */
  | 'refusal';

/** What the UI shows as it happens. */
export type AgentEvent =
  | { readonly type: 'text'; readonly text: string }
  | {
      readonly type: 'tool_call';
      readonly id: string;
      readonly name: string;
      readonly input: unknown;
    }
  | {
      readonly type: 'tool_result';
      readonly callId: string;
      readonly name: string;
      readonly content: string;
      readonly isError: boolean;
    }
  | {
      readonly type: 'done';
      readonly reason: AgentStopReason;
      /** Every model call of this ask added up. */
      readonly usage: Usage;
      /** The whole conversation, to continue it with the next ask. */
      readonly messages: readonly Message[];
    };

/** What a call that was never run tells the model, so the conversation stays complete. */
const NOT_RUN = 'Not run: this ask reached its step limit.';

/**
 * Runs one admin ask: call the model, run the tools it asks for, send the results back, and repeat
 * until it answers or a limit stops it. Tools run one at a time, in the order asked.
 */
export async function* runAgent(options: AgentOptions): AsyncGenerator<AgentEvent> {
  const { model, system, tools, maxTurns, maxOutputTokens, budget, signal } = options;
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const definitions: ToolDefinition[] = tools.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  }));
  const messages: Message[] = [...options.messages];
  let usage: Usage = { inputTokens: 0, outputTokens: 0 };
  const done = (reason: AgentStopReason): AgentEvent => ({
    type: 'done',
    reason,
    usage,
    messages: [...messages],
  });

  for (let turn = 1; ; turn += 1) {
    signal?.throwIfAborted();
    const request: ModelRequest = {
      system,
      messages: [...messages],
      tools: definitions,
      maxOutputTokens,
    };
    if (budget && !(await budget.reserve(request))) {
      yield done('budget');
      return;
    }

    const reply: ContentPart[] = [];
    const calls: { id: string; name: string; input: unknown }[] = [];
    let stopReason: StopReason = 'end';
    for await (const event of model.stream(request, signal)) {
      if (event.type === 'text') {
        // Join the pieces into one text part for the conversation.
        const last = reply.at(-1);
        if (last?.type === 'text') {
          reply[reply.length - 1] = { ...last, text: last.text + event.text };
        } else {
          reply.push({ type: 'text', text: event.text });
        }
        yield event;
      } else if (event.type === 'tool_call') {
        reply.push({ type: 'tool_call', id: event.id, name: event.name, input: event.input });
        calls.push(event);
        yield event;
      } else {
        stopReason = event.stopReason;
        usage = {
          inputTokens: usage.inputTokens + event.usage.inputTokens,
          outputTokens: usage.outputTokens + event.usage.outputTokens,
        };
        await budget?.settle(event.usage);
      }
    }
    if (reply.length > 0) messages.push({ role: 'assistant', content: reply });

    if (calls.length === 0) {
      yield done(stopReason === 'max_tokens' || stopReason === 'refusal' ? stopReason : 'answered');
      return;
    }

    const lastTurn = turn >= maxTurns;
    const results: ContentPart[] = [];
    for (const call of calls) {
      const result = lastTurn
        ? { content: NOT_RUN, isError: true }
        : await runTool(byName.get(call.name), call, signal);
      results.push({ type: 'tool_result', callId: call.id, ...result });
      yield { type: 'tool_result', callId: call.id, name: call.name, ...result };
    }
    messages.push({ role: 'user', content: results });

    if (lastTurn) {
      yield done('turn_limit');
      return;
    }
  }
}

const runTool = async (
  tool: AgentTool | undefined,
  call: { name: string; input: unknown },
  signal?: AbortSignal,
): Promise<{ content: string; isError: boolean }> => {
  if (!tool) return { content: `There is no tool called ${call.name}.`, isError: true };
  signal?.throwIfAborted();
  try {
    return { content: await tool.run(call.input, signal), isError: false };
  } catch (error) {
    if (error instanceof ToolError) return { content: error.message, isError: true };
    throw error;
  }
};
