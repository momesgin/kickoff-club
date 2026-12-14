import 'server-only';

import { createAnthropicModel } from '@kickoff/agent';

import { env } from '../../env.ts';

import type { ModelAdapter } from '@kickoff/agent';

/** The model behind the assistant: the one the import readers use. */
export const ASSISTANT_MODEL = 'claude-haiku-5-5';

let model: ModelAdapter | undefined;

/** The assistant's model, or null when no Claude API key is set (the assistant is off then). */
export const assistantModel = (): ModelAdapter | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (model ??= createAnthropicModel({ apiKey, model: ASSISTANT_MODEL }));
};

/** Whether the assistant is offered at all. */
export const assistantEnabled = (): boolean => Boolean(env().ANTHROPIC_API_KEY);
