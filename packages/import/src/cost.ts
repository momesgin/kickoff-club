import type { TokenUsage } from './reader.ts';

/**
 * Price per million tokens in US cents, input and output, for prompts up to 100K tokens (a
 * screenshot is a few thousand). Only models we use are listed, so a new one fails loudly.
 */
const CENTS_PER_MILLION: Readonly<Record<string, { input: number; output: number }>> = {
  'claude-haiku-5-5': { input: 10, output: 50 },
};

/**
 * What a reading cost, in millionths of a cent, rounded up: whole numbers add up exactly, which
 * the spend caps need. Throws for a model without a price.
 */
export const readingCost = (model: string, usage: TokenUsage): number => {
  const price = CENTS_PER_MILLION[model];
  if (!price) throw new Error(`No price for ${model}.`);
  return usage.inputTokens * price.input + usage.outputTokens * price.output;
};

/** Millionths of a cent as dollars, for people: "$0.0021". */
export const formatDollars = (microCents: number): string =>
  `$${(microCents / 100_000_000).toFixed(4)}`;
