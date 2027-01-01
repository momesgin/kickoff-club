import 'server-only';

import { createAnthropicModel } from '@kickoff/agent';

import { env } from '../../env.ts';
import { ASSISTANT_MODEL } from './ask.ts';

import type { ModelAdapter } from '@kickoff/agent';

let model: ModelAdapter | undefined;

/** The assistant's model, or null when no Claude API key is set (the assistant is off then). */
export const assistantModel = (): ModelAdapter | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (model ??= createAnthropicModel({ apiKey, model: ASSISTANT_MODEL }));
};

/** Whether the assistant is offered at all. */
export const assistantEnabled = (): boolean => Boolean(env().ANTHROPIC_API_KEY);

/**
 * Whether a league's pages offer the assistant to this member (#723): to admins and co-admins,
 * whose tools the assistant has. To open it to every player, change this and the tools in ask.ts.
 */
export const offersAssistant = (role: 'admin' | 'co_admin' | 'player'): boolean =>
  assistantEnabled() && role !== 'player';
