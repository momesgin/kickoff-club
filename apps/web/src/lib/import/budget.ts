import {
  LOGO_SHEET_MAX_TOKENS,
  LOGO_SHEET_MODEL,
  readingCost,
  SCREENSHOT_MODEL,
} from '@kickoff/import';

import type { SpendCaps } from '@kickoff/db';

/** Millionths of a cent in a cent: the unit spend is counted in. */
const MICRO_PER_CENT = 1_000_000;

/** One pool may spend up to $1 a month on reading screenshots: ~500 of them at ~0.2¢ each. */
export const POOL_MONTHLY_CENTS = 100;

/** This month's caps: per pool, and for all pools together (from the environment). */
export const spendCaps = (totalCents: number): SpendCaps => ({
  perPool: POOL_MONTHLY_CENTS * MICRO_PER_CENT,
  total: totalCents * MICRO_PER_CENT,
});

/**
 * The most one reading could cost, booked before the call: a large image and the reader's whole
 * output allowance (16K tokens, see the Anthropic adapter). Real readings cost about a tenth.
 */
export const MOST_PER_READING = readingCost(SCREENSHOT_MODEL, {
  inputTokens: 10_000,
  outputTokens: 16_000,
});

/**
 * The most finding the logos in one image could cost (#212), booked before the call: a large
 * image and the logo reader's whole output allowance. It counts against the same caps.
 */
export const MOST_PER_LOGO_SHEET = readingCost(LOGO_SHEET_MODEL, {
  inputTokens: 10_000,
  outputTokens: LOGO_SHEET_MAX_TOKENS,
});

/** Spend for people: "0.3¢". */
export const formatCents = (microCents: number): string => {
  const cents = microCents / MICRO_PER_CENT;
  return `${cents < 10 ? cents.toFixed(1) : String(Math.round(cents))}¢`;
};
