import { reserveAiSpend, settleAiSpend } from '@kickoff/db';
import { readingCost } from '@kickoff/import';

import type { ModelRequest, TurnBudget } from '@kickoff/agent';
import type { Database, SpendCaps } from '@kickoff/db';

/** About one token for every 3 characters of the request, as with CSV files. */
const estimateInputTokens = ({ system, messages, tools }: ModelRequest): number =>
  Math.ceil(JSON.stringify({ system, messages, tools }).length / 3);

export interface AssistantBudgetOptions {
  readonly db: Database;
  readonly poolId: string;
  /** The model id, which sets the price. */
  readonly model: string;
  readonly caps: SpendCaps;
  readonly now: () => Date;
}

/**
 * Each model call of an ask books its most possible cost against the same caps as the import, then
 * lowers it to what the call really cost. When a cap is reached, the ask stops with reason
 * `budget`.
 */
export const assistantBudget = ({
  db,
  poolId,
  model,
  caps,
  now,
}: AssistantBudgetOptions): TurnBudget => {
  let reservation: string | undefined;
  return {
    reserve: async (request) => {
      const upTo = readingCost(model, {
        inputTokens: estimateInputTokens(request),
        outputTokens: request.maxOutputTokens,
      });
      const result = await reserveAiSpend(db, {
        poolId,
        purpose: 'assistant',
        upTo,
        caps,
        now: now(),
      });
      if (result.status !== 'reserved') return false;
      reservation = result.id;
      return true;
    },
    settle: async (usage) => {
      if (reservation === undefined) return;
      await settleAiSpend(db, reservation, readingCost(model, usage));
      reservation = undefined;
    },
  };
};
