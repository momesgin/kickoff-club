import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { ScreenshotReadError } from '../../reader.ts';
import { screenshotSchema } from '../../screenshot.ts';
import { READ_SCREENSHOT_PROMPT } from './prompt.ts';

import type { ScreenshotImage, ScreenshotReader } from '../../reader.ts';

/** Haiku: in Mo's test it read the standings exactly and 98-99% of grid cells, at ~$0.002 each. */
export const SCREENSHOT_MODEL = 'claude-haiku-5-5';

export interface AnthropicReaderOptions {
  readonly apiKey: string;
  /** For tests: answer from a recording instead of the network. */
  readonly fetch?: typeof fetch;
}

/**
 * Reads screenshots with Claude, held to the screenshot schema by structured outputs, so the
 * answer always parses. A refusal or a cut-off answer is an error, never a half reading.
 */
export const createAnthropicReader = ({
  apiKey,
  fetch: customFetch,
}: AnthropicReaderOptions): ScreenshotReader => {
  const client = new Anthropic({
    apiKey,
    maxRetries: 2,
    ...(customFetch && { fetch: customFetch }),
  });

  return {
    async read(image: ScreenshotImage) {
      const response = await client.messages.parse({
        model: SCREENSHOT_MODEL,
        // A 12-player grid with 10 matches is ~3K tokens of JSON; this leaves plenty of room.
        max_tokens: 16000,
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
              { type: 'text', text: READ_SCREENSHOT_PROMPT },
            ],
          },
        ],
        output_config: { format: zodOutputFormat(screenshotSchema) },
      });

      if (response.stop_reason === 'refusal') throw new ScreenshotReadError('declined');
      if (response.stop_reason === 'max_tokens') throw new ScreenshotReadError('too-long');
      if (!response.parsed_output) throw new ScreenshotReadError('unreadable');
      return {
        screenshot: response.parsed_output,
        model: SCREENSHOT_MODEL,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
};
