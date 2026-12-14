/**
 * The one way the pool assistant talks to an AI model (#371). Every AI company's chat API has the
 * same few ideas under its own names: messages made of parts, tools the model may call, and a
 * reply that streams in. These types name them once, and each company gets an adapter that maps
 * them to its API. The agent loop, the tools and the UI only ever see these types.
 */

/** Image types every provider we'd use accepts. */
export type ImageType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

/** A part of a message. */
export type ContentPart =
  | { readonly type: 'text'; readonly text: string }
  /** An image, base64 encoded, such as a screenshot the admin attached. */
  | { readonly type: 'image'; readonly mediaType: ImageType; readonly data: string }
  /** The model asking to run a tool. Only in assistant messages. */
  | {
      readonly type: 'tool_call';
      readonly id: string;
      readonly name: string;
      readonly input: unknown;
    }
  /** What a tool returned, answering the call with the same id. Only in user messages. */
  | {
      readonly type: 'tool_result';
      readonly callId: string;
      readonly content: string;
      readonly isError?: boolean;
    };

export interface Message {
  readonly role: 'user' | 'assistant';
  readonly content: readonly ContentPart[];
}

/** A JSON Schema object, as the model sees it. */
export type JsonSchema = Readonly<Record<string, unknown>>;

/** A tool the model may call: its name, when to use it, and the shape of its input. */
export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: JsonSchema;
}

export interface ModelRequest {
  /** Instructions that hold for the whole conversation. */
  readonly system: string;
  readonly messages: readonly Message[];
  readonly tools: readonly ToolDefinition[];
  /** The most the reply may be. The model stops there, with stop reason `max_tokens`. */
  readonly maxOutputTokens: number;
}

/**
 * Why the model stopped: it finished, it wants tools run (`tool_calls`), it ran out of room, or
 * it declined to answer.
 */
export type StopReason = 'end' | 'tool_calls' | 'max_tokens' | 'refusal';

export interface Usage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

/**
 * What a reply streams back. Text comes in pieces as it is written. A tool call comes whole, once
 * its input is complete. `done` is always last.
 */
export type ModelEvent =
  | { readonly type: 'text'; readonly text: string }
  | {
      readonly type: 'tool_call';
      readonly id: string;
      readonly name: string;
      readonly input: unknown;
    }
  | { readonly type: 'done'; readonly stopReason: StopReason; readonly usage: Usage };

/** One AI model from one company. */
export interface ModelAdapter {
  /** Who runs the model, such as `anthropic`. */
  readonly provider: string;
  /** The model's id at that provider, for logs and the spend cap. */
  readonly model: string;
  /**
   * Sends one request and streams the reply. Throws `ModelError` when the provider fails, so a
   * caller never has to know one company's errors.
   */
  stream(request: ModelRequest, signal?: AbortSignal): AsyncIterable<ModelEvent>;
}

/** Why a model call failed, in words the app can act on. */
export type ModelErrorReason =
  /** Too many requests, or the provider is overloaded: worth trying later. */
  | 'busy'
  /** The request was turned away, such as a bad key or an input that is too long. */
  | 'rejected'
  /** The network or the provider failed. */
  | 'failed';

export class ModelError extends Error {
  readonly reason: ModelErrorReason;

  constructor(reason: ModelErrorReason, options?: { cause?: unknown }) {
    super(`The model call failed: ${reason}.`, options);
    this.name = 'ModelError';
    this.reason = reason;
  }
}
