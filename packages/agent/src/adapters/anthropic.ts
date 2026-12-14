import Anthropic from '@anthropic-ai/sdk';

import { ModelError } from '../model.ts';

import type { ContentPart, Message, ModelAdapter, StopReason } from '../model.ts';
import type {
  ContentBlockParam,
  MessageParam,
  StopReason as AnthropicStopReason,
  Tool,
} from '@anthropic-ai/sdk/resources/messages';

export interface AnthropicModelOptions {
  readonly apiKey: string;
  /** The model id, such as `claude-haiku-5-5`. */
  readonly model: string;
  /** For tests: answer from a recording instead of the network. */
  readonly fetch?: typeof fetch;
}

const toPart = (part: ContentPart): ContentBlockParam => {
  switch (part.type) {
    case 'text':
      return { type: 'text', text: part.text };
    case 'image':
      return {
        type: 'image',
        source: { type: 'base64', media_type: part.mediaType, data: part.data },
      };
    case 'tool_call':
      return { type: 'tool_use', id: part.id, name: part.name, input: part.input };
    case 'tool_result':
      return {
        type: 'tool_result',
        tool_use_id: part.callId,
        content: part.content,
        ...(part.isError && { is_error: true }),
      };
  }
};

const toMessage = (message: Message): MessageParam => ({
  role: message.role,
  content: message.content.map(toPart),
});

const STOP_REASONS: Readonly<Record<AnthropicStopReason, StopReason>> = {
  end_turn: 'end',
  stop_sequence: 'end',
  pause_turn: 'end',
  tool_use: 'tool_calls',
  max_tokens: 'max_tokens',
  model_context_window_exceeded: 'max_tokens',
  refusal: 'refusal',
};

/**
 * Our stop reason for Claude's. TypeScript makes STOP_REASONS cover every reason this SDK version
 * knows, but the API can add one before we update it. A reason we don't know counts as `end`.
 */
const toStopReason = (reason: string): StopReason =>
  (STOP_REASONS as Readonly<Partial<Record<string, StopReason>>>)[reason] ?? 'end';

/** Claude's errors in the adapter's words. 529 is Claude's "overloaded". */
const toModelError = (cause: unknown): ModelError => {
  if (cause instanceof Anthropic.APIError && cause.status !== undefined) {
    const busy = cause.status === 429 || cause.status === 529;
    return new ModelError(busy ? 'busy' : cause.status < 500 ? 'rejected' : 'failed', { cause });
  }
  return new ModelError('failed', { cause });
};

/**
 * Claude through the Messages API, streamed (#371). Claude sends a tool call's input in pieces of
 * JSON; this adapter joins them and hands the loop each call whole.
 */
export const createAnthropicModel = ({
  apiKey,
  model,
  fetch: customFetch,
}: AnthropicModelOptions): ModelAdapter => {
  const client = new Anthropic({
    apiKey,
    maxRetries: 2,
    ...(customFetch && { fetch: customFetch }),
  });

  return {
    provider: 'anthropic',
    model,
    async *stream(request, signal) {
      const calls = new Map<number, { id: string; name: string; json: string }>();
      let stopReason: StopReason = 'end';
      let inputTokens = 0;
      let outputTokens = 0;

      try {
        const stream = await client.messages.create(
          {
            model,
            system: request.system,
            messages: request.messages.map(toMessage),
            tools: request.tools.map((tool): Tool => ({
              name: tool.name,
              description: tool.description,
              input_schema: tool.inputSchema as Tool.InputSchema,
            })),
            max_tokens: request.maxOutputTokens,
            stream: true,
          },
          { ...(signal && { signal }) },
        );

        for await (const event of stream) {
          switch (event.type) {
            case 'message_start':
              inputTokens = event.message.usage.input_tokens;
              outputTokens = event.message.usage.output_tokens;
              break;
            case 'content_block_start':
              if (event.content_block.type === 'tool_use') {
                const { id, name } = event.content_block;
                calls.set(event.index, { id, name, json: '' });
              }
              break;
            case 'content_block_delta':
              if (event.delta.type === 'text_delta') {
                yield { type: 'text', text: event.delta.text };
              } else if (event.delta.type === 'input_json_delta') {
                const call = calls.get(event.index);
                if (call) call.json += event.delta.partial_json;
              }
              break;
            case 'content_block_stop': {
              const call = calls.get(event.index);
              if (call) {
                calls.delete(event.index);
                // A tool with no input sends no JSON at all.
                const input: unknown = call.json === '' ? {} : JSON.parse(call.json);
                yield { type: 'tool_call', id: call.id, name: call.name, input };
              }
              break;
            }
            case 'message_delta':
              outputTokens = event.usage.output_tokens;
              if (event.delta.stop_reason) stopReason = toStopReason(event.delta.stop_reason);
              break;
            case 'message_stop':
              break;
          }
        }
      } catch (cause) {
        if (signal?.aborted) throw cause;
        throw toModelError(cause);
      }

      yield { type: 'done', stopReason, usage: { inputTokens, outputTokens } };
    },
  };
};
