import {
  createPoolReadTools,
  createPoolWriteTools,
  NotPoolAdminError,
  runAgent,
} from '@kickoff/agent';
import { consumeRequestLimit } from '@kickoff/db';
import { z } from 'zod';

import { assistantBudget } from './budget.ts';

import type { AgentEvent, AgentTool, Message, ModelAdapter } from '@kickoff/agent';
import type { Database, SpendCaps } from '@kickoff/db';
import type { Proposal } from '@kickoff/pool-actions';

/** Asks each person can make on each pool: about one a minute, with the spend cap behind it. */
export const ASSISTANT_LIMIT = { limit: 60, windowMs: 60 * 60 * 1000 };

/** The model behind the assistant: the one the import readers use. */
export const ASSISTANT_MODEL = 'claude-haiku-5-5';

/** The most model calls for one ask, and the most each reply may be. */
export const MAX_TURNS = 8;
export const MAX_OUTPUT_TOKENS = 1024;

/** The biggest request body the route reads. Past it the browser starts a new conversation. */
export const MAX_BODY_CHARS = 1_000_000;

/**
 * How much of the conversation goes to the model: the latest asks that fit, about 20K tokens.
 * Every model call sends it again, so this keeps each call's cost about the same however long
 * the conversation gets.
 */
export const MAX_CONTEXT_CHARS = 60_000;

const partSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('tool_call'), id: z.string(), name: z.string(), input: z.unknown() }),
  z.object({
    type: z.literal('tool_result'),
    callId: z.string(),
    content: z.string(),
    isError: z.boolean().optional(),
  }),
]);

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.array(partSchema).min(1),
});

/** A message the admin typed, as opposed to tool results the loop sends back. */
const isAsk = (message: Message | undefined): boolean =>
  message?.role === 'user' && message.content.some((part) => part.type === 'text');

/** The conversation so far, from the browser, ending with the admin's new ask. */
const bodySchema = z.object({
  messages: z
    .array(messageSchema)
    .min(1)
    .refine((messages) => isAsk(messages.at(-1)), 'The last message is the ask.'),
});

/**
 * The latest asks, with their replies and tool steps, that fit in `MAX_CONTEXT_CHARS`, and always
 * the newest ask. It cuts only where an ask starts, so no tool call loses its result.
 */
export const recentAsks = <T extends Message>(messages: readonly T[]): T[] => {
  let start = messages.length - 1;
  let size = JSON.stringify(messages[start]).length;
  for (let index = start - 1; index >= 0; index -= 1) {
    size += JSON.stringify(messages[index]).length;
    if (size > MAX_CONTEXT_CHARS) break;
    if (isAsk(messages[index])) start = index;
  }
  return messages.slice(start);
};

/** What the response streams, one JSON object per line. */
export type AssistantEvent =
  | AgentEvent
  | { readonly type: 'proposal'; readonly proposal: Proposal }
  | { readonly type: 'error'; readonly message: string };

/** What the model is told before every ask. The evals check it with the tools. */
export const systemPrompt = (today: Date) =>
  [
    'You help the admin of one Kickoff Club league, a football prediction game.',
    `Today is ${today.toISOString().slice(0, 10)}.`,
    'Help only with this league. For anything else, say in one sentence that you can’t help.',
    'Look things up with the tools rather than guess.',
    'Changes are only proposed: the admin approves each one on its card.',
    'Keep answers short.',
  ].join(' ');

export interface AskOptions {
  readonly db: Database;
  readonly userId: string;
  readonly poolId: string;
  readonly model: ModelAdapter;
  readonly caps: SpendCaps;
  readonly now: () => Date;
}

const problem = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({ error: message }, { status, headers });

/** The tools for the person's role. Throws NotPoolAdminError for players and outsiders. */
export const assistantTools = async (
  options: Pick<AskOptions, 'db' | 'userId' | 'poolId' | 'now'>,
  propose: (proposal: Proposal) => Promise<void>,
): Promise<AgentTool[]> => [
  ...(await createPoolReadTools(options)),
  ...(await createPoolWriteTools({ ...options, propose })),
];

/**
 * Runs one assistant ask on a pool (#382) and streams its steps as they happen. Admins get the
 * read and write tools, co-admins the read tools. Write tools only propose, so nothing in the pool
 * changes here.
 */
export const answerAsk = async (request: Request, options: AskOptions): Promise<Response> => {
  if (!z.uuid().safeParse(options.poolId).success) return problem(404, 'No such league.');
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return problem(415, 'Send the conversation as JSON.');
  }

  const proposals: Proposal[] = [];
  let tools: AgentTool[];
  try {
    tools = await assistantTools(options, (proposal) => {
      proposals.push(proposal);
      return Promise.resolve();
    });
  } catch (error) {
    if (error instanceof NotPoolAdminError) return problem(403, error.message);
    throw error;
  }

  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return problem(413, 'This conversation is too long. Start a new one.');
  }
  const parsed = bodySchema.safeParse(safeJson(text));
  if (!parsed.success) return problem(400, 'The conversation could not be read.');

  const { db, userId, poolId, model, caps, now } = options;
  const allowed = await consumeRequestLimit(
    db,
    `assistant:${poolId}:${userId}`,
    ASSISTANT_LIMIT,
    now(),
  );
  if (!allowed) {
    return problem(429, 'Too many asks. Try again in an hour.', {
      'Retry-After': String(ASSISTANT_LIMIT.windowMs / 1000),
    });
  }

  // Stops the ask when the browser goes away or stops reading.
  const cancelled = new AbortController();
  const signal = AbortSignal.any([request.signal, cancelled.signal]);
  const events = runAgent({
    model,
    system: systemPrompt(now()),
    tools,
    messages: recentAsks(parsed.data.messages),
    maxTurns: MAX_TURNS,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    budget: assistantBudget({ db, poolId, model: model.model, caps, now }),
    signal,
  });

  const encoder = new TextEncoder();
  const line = (event: AssistantEvent) => encoder.encode(`${JSON.stringify(event)}\n`);
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          // A proposal comes from the tool that just ran, so it goes out before that tool's result.
          for (const proposal of proposals.splice(0)) {
            controller.enqueue(line({ type: 'proposal', proposal }));
          }
          controller.enqueue(line(event));
        }
      } catch (error) {
        if (signal.aborted) return;
        console.error('The assistant failed.', error);
        controller.enqueue(line({ type: 'error', message: 'The assistant stopped. Try again.' }));
      }
      controller.close();
    },
    cancel() {
      cancelled.abort();
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
