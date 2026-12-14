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

/** The Claude API key, unless there is none or the kill switch is on (#50). */
const claudeKey = (): string | undefined => {
  const { ANTHROPIC_API_KEY, AI_DISABLED } = env();
  return AI_DISABLED ? undefined : ANTHROPIC_API_KEY;
};

let reader: ScreenshotReader | undefined;

/** The screenshot reader, or null without a Claude API key or with AI off (the import is hidden). */
export const screenshotReader = (): ScreenshotReader | null => {
  const apiKey = claudeKey();
  if (!apiKey) return null;
  return (reader ??= createAnthropicReader({ apiKey }));
};

let csvReader: CsvSheetReader | undefined;

/** The CSV reader (#45), or null without a Claude API key or with AI off (the import is hidden). */
export const csvSheetReader = (): CsvSheetReader | null => {
  const apiKey = claudeKey();
  if (!apiKey) return null;
  return (csvReader ??= createAnthropicCsvReader({ apiKey }));
};

let logoReader: LogoSheetReader | undefined;

/** The team logo finder (#212), or null without a Claude API key or with AI off (no button). */
export const logoSheetReader = (): LogoSheetReader | null => {
  const apiKey = claudeKey();
  if (!apiKey) return null;
  return (logoReader ??= createAnthropicLogoSheetReader({ apiKey }));
};

/** Whether history import is offered at all. */
export const importEnabled = (): boolean => claudeKey() !== undefined;

export const importCaps = (): SpendCaps => spendCaps(env().IMPORT_MONTHLY_BUDGET_CENTS);
