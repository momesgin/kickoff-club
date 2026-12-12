import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { logoSheetSchema } from '../../logo-sheet.ts';
import { ScreenshotReadError } from '../../reader.ts';
import { READ_LOGO_SHEET_PROMPT } from './prompt.ts';
import { SCREENSHOT_MODEL } from './reader.ts';

import type { LogoSheetReader, ScreenshotImage } from '../../reader.ts';
import type { AnthropicReaderOptions } from './reader.ts';

/** The same model as the screenshot import: one image, one cheap call (#212). */
export const LOGO_SHEET_MODEL = SCREENSHOT_MODEL;

/** 40 logos are ~2K tokens of JSON; this leaves room and keeps the most a call can cost low. */
export const LOGO_SHEET_MAX_TOKENS = 4000;

/**
 * Finds the logos in one image with Claude, held to the logo sheet schema by structured outputs.
 * A refusal or a cut-off answer is an error, never a half reading.
 */
export const createAnthropicLogoSheetReader = ({
  apiKey,
  fetch: customFetch,
}: AnthropicReaderOptions): LogoSheetReader => {
  const client = new Anthropic({
    apiKey,
    maxRetries: 2,
    ...(customFetch && { fetch: customFetch }),
  });

  return {
    async read(image: ScreenshotImage) {
      const response = await client.messages.parse({
        model: LOGO_SHEET_MODEL,
        max_tokens: LOGO_SHEET_MAX_TOKENS,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: image.mediaType,
                  data: Buffer.from(image.data).toString('base64'),
                },
              },
              { type: 'text', text: READ_LOGO_SHEET_PROMPT },
            ],
          },
        ],
        output_config: { format: zodOutputFormat(logoSheetSchema) },
      });

      if (response.stop_reason === 'refusal') throw new ScreenshotReadError('declined');
      if (response.stop_reason === 'max_tokens') throw new ScreenshotReadError('too-long');
      if (!response.parsed_output) throw new ScreenshotReadError('unreadable');
      return {
        sheet: response.parsed_output,
        model: LOGO_SHEET_MODEL,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
};
