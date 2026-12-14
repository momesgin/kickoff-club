import 'server-only';

import {
  createAnthropicCsvReader,
  createAnthropicLogoSheetReader,
  createAnthropicReader,
} from '@kickoff/import';

import { env } from '../../env.ts';
import { spendCaps } from './budget.ts';

import type { SpendCaps } from '@kickoff/db';
import type { CsvSheetReader, LogoSheetReader, ScreenshotReader } from '@kickoff/import';

let reader: ScreenshotReader | undefined;

/** The screenshot reader, or null when no Claude API key is set (the import is hidden then). */
export const screenshotReader = (): ScreenshotReader | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (reader ??= createAnthropicReader({ apiKey }));
};

let csvReader: CsvSheetReader | undefined;

/** The CSV reader (#45), or null when no Claude API key is set (the import is hidden then). */
export const csvSheetReader = (): CsvSheetReader | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (csvReader ??= createAnthropicCsvReader({ apiKey }));
};

let logoReader: LogoSheetReader | undefined;

/** The team logo finder (#212), or null when no Claude API key is set (its button is hidden). */
export const logoSheetReader = (): LogoSheetReader | null => {
  const apiKey = env().ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return (logoReader ??= createAnthropicLogoSheetReader({ apiKey }));
};

/** Whether history import is offered at all. */
export const importEnabled = (): boolean => Boolean(env().ANTHROPIC_API_KEY);

export const importCaps = (): SpendCaps => spendCaps(env().IMPORT_MONTHLY_BUDGET_CENTS);
