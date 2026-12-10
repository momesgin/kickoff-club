import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { ScreenshotReadError } from '../../reader.ts';
import { createAnthropicReader, SCREENSHOT_MODEL } from './reader.ts';

const recording = (name: string) =>
  readFile(new URL(`./recordings/${name}.json`, import.meta.url), 'utf8');

/** A fetch that answers every request with a recording, and keeps the request body. */
const replay = (name: string) => {
  const sent: unknown[] = [];
  const fetch: typeof globalThis.fetch = async (_url, init) => {
    sent.push(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
    return new Response(await recording(name), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  return { fetch, sent };
};

const image = { data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mediaType: 'image/png' } as const;

describe('createAnthropicReader', () => {
  it('sends the image with the schema and returns the reading with its usage', async () => {
    const { fetch, sent } = replay('picks-grid');
    const reading = await createAnthropicReader({ apiKey: 'test', fetch }).read(image);

    expect(reading.model).toBe(SCREENSHOT_MODEL);
    expect(reading.usage).toEqual({ inputTokens: 1840, outputTokens: 2210 });
    expect(reading.screenshot.kind).toBe('picks_grid');
    expect(reading.screenshot.picks.map((row) => row.name)).toEqual([
      'Dara',
      'Priya',
      'tom b',
      'Sam',
    ]);

    expect(sent[0]).toMatchObject({
      model: SCREENSHOT_MODEL,
      output_config: { format: { type: 'json_schema' } },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/png', data: 'iVBORw==' },
            },
            { type: 'text' },
          ],
        },
      ],
    });
  });

  it('reads a standings table', async () => {
    const { fetch } = replay('standings');
    const { screenshot } = await createAnthropicReader({ apiKey: 'test', fetch }).read(image);
    expect(screenshot.standings[0]).toEqual({
      rank: 1,
      name: 'Priya',
      won: 21,
      lost: 9,
      points: 21,
    });
  });

  it('turns a refusal into an error, never a half reading', async () => {
    const { fetch } = replay('refusal');
    await expect(createAnthropicReader({ apiKey: 'test', fetch }).read(image)).rejects.toEqual(
      new ScreenshotReadError('declined'),
    );
  });
});
