import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { ScreenshotReadError } from '../../reader.ts';
import { createAnthropicLogoSheetReader, LOGO_SHEET_MODEL } from './logo-reader.ts';

const recording = (name: string) =>
  readFile(new URL(`./recordings/${name}.json`, import.meta.url), 'utf8');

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

const image = { data: new Uint8Array([0xff, 0xd8, 0xff]), mediaType: 'image/jpeg' } as const;

describe('createAnthropicLogoSheetReader', () => {
  it('sends the image with the schema and returns each logo’s box and name', async () => {
    const { fetch, sent } = replay('logo-sheet');
    const reading = await createAnthropicLogoSheetReader({ apiKey: 'test', fetch }).read(image);

    expect(reading.model).toBe(LOGO_SHEET_MODEL);
    expect(reading.usage).toEqual({ inputTokens: 1580, outputTokens: 390 });
    expect(reading.sheet.logos.map((logo) => logo.name)).toEqual([
      'Arsenal',
      'Chelsea',
      'Spurs',
      'Brighton',
    ]);
    expect(reading.sheet.logos[3]).toMatchObject({
      named_by: 'badge',
      box: { left: 790, top: 60, right: 960, bottom: 300 },
    });

    expect(sent[0]).toMatchObject({
      model: LOGO_SHEET_MODEL,
      max_tokens: 4000,
      output_config: { format: { type: 'json_schema' } },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg' } },
            { type: 'text' },
          ],
        },
      ],
    });
  });

  it('turns a refusal into an error', async () => {
    const { fetch } = replay('refusal');
    await expect(
      createAnthropicLogoSheetReader({ apiKey: 'test', fetch }).read(image),
    ).rejects.toEqual(new ScreenshotReadError('declined'));
  });
});
