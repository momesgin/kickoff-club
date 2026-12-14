import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { csvSheetSchema } from '../../csv.ts';
import { ScreenshotReadError } from '../../reader.ts';
import { READ_CSV_PROMPT } from './prompt.ts';
import { SCREENSHOT_MODEL } from './reader.ts';

import type { CsvSheetReader } from '../../reader.ts';
import type { AnthropicReaderOptions } from './reader.ts';

/** The same model as the screenshot import: the file's text, one cheap call (#45). */
export const CSV_MODEL_ID = SCREENSHOT_MODEL;

/**
 * The most the SDK allows without streaming. It fits about 7,000 picks (half a season for a
 * 20-player pool); a bigger file is turned away as too long and can be split.
 */
export const CSV_MAX_TOKENS = 16000;

/**
 * Reads a CSV file's text with Claude, held to the CSV sheet schema by structured outputs, so
 * any layout comes back in one shape. A refusal or a cut-off answer is an error.
 */
export const createAnthropicCsvReader = ({
  apiKey,
  fetch: customFetch,
}: AnthropicReaderOptions): CsvSheetReader => {
  const client = new Anthropic({
    apiKey,
    maxRetries: 2,
    ...(customFetch && { fetch: customFetch }),
  });

  return {
    async read(text: string) {
      const response = await client.messages.parse({
        model: CSV_MODEL_ID,
        max_tokens: CSV_MAX_TOKENS,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: READ_CSV_PROMPT },
              { type: 'text', text: `<csv>\n${text}\n</csv>` },
            ],
          },
        ],
        output_config: { format: zodOutputFormat(csvSheetSchema) },
      });

      if (response.stop_reason === 'refusal') throw new ScreenshotReadError('declined');
      if (response.stop_reason === 'max_tokens') throw new ScreenshotReadError('too-long');
      if (!response.parsed_output) throw new ScreenshotReadError('unreadable');
      return {
        sheet: response.parsed_output,
        model: CSV_MODEL_ID,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
};
