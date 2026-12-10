import 'server-only';

import { createAnthropicReader } from '@kickoff/import';

import { env } from '../../env.ts';
import { spendCaps } from './budget.ts';

import type { SpendCaps } from '@kickoff/db';
import type { ScreenshotReader } from '@kickoff/import';

let reader: ScreenshotReader | undefined;

/** The screenshot reader, or null when no Claude API key is set (the import is hidden then). */
export const screenshotReader = (): ScreenshotReader | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (reader ??= createAnthropicReader({ apiKey }));
};

/** Whether history import is offered at all. */
export const importEnabled = (): boolean => Boolean(env().ANTHROPIC_API_KEY);

export const importCaps = (): SpendCaps => spendCaps(env().IMPORT_MONTHLY_BUDGET_CENTS);
