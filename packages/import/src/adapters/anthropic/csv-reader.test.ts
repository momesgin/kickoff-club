import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { ScreenshotReadError } from '../../reader.ts';
import { createAnthropicCsvReader, CSV_MODEL_ID } from './csv-reader.ts';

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

const text = 'Player,Week,Match,Pick\nDara,1,ARS-CHE,ARS\nPriya,1,ARS-CHE,draw';

describe('createAnthropicCsvReader (#45)', () => {
  it('sends the file’s text with the schema and returns one shape with its usage', async () => {
    const { fetch, sent } = replay('csv-sheet');
    const reading = await createAnthropicCsvReader({ apiKey: 'test', fetch }).read(text);

    expect(reading.model).toBe(CSV_MODEL_ID);
    expect(reading.usage).toEqual({ inputTokens: 420, outputTokens: 96 });
    expect(reading.sheet).toEqual({
      kind: 'picks',
      matches: [{ home: 'Arsenal', away: 'Chelsea' }],
      players: [
        { name: 'Dara', picks: ['H'] },
        { name: 'Priya', picks: ['D'] },
      ],
      standings: [],
      doubts: [],
    });

    expect(sent[0]).toMatchObject({
      model: CSV_MODEL_ID,
      output_config: { format: { type: 'json_schema' } },
      messages: [
        {
          role: 'user',
          content: [{ type: 'text' }, { type: 'text', text: `<csv>\n${text}\n</csv>` }],
        },
      ],
    });
  });

  it('reads a standings table (#444)', async () => {
    const { fetch } = replay('csv-standings');
    const { sheet } = await createAnthropicCsvReader({ apiKey: 'test', fetch }).read(
      'Player,Points\nPriya,42\nDara,38',
    );
    expect(sheet.kind).toBe('standings');
    expect(sheet.standings).toEqual([
      { name: 'Priya', points: 42 },
      { name: 'Dara', points: 38 },
    ]);
  });

  it('turns a refusal into an error, never a half reading', async () => {
    const { fetch } = replay('refusal');
    await expect(createAnthropicCsvReader({ apiKey: 'test', fetch }).read(text)).rejects.toEqual(
      new ScreenshotReadError('declined'),
    );
  });
});
