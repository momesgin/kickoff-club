import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { checkReading, imageFingerprint } from './checks.ts';
import { screenshotSchema } from './screenshot.ts';

import type { Screenshot } from './screenshot.ts';

const recorded = async (name: string): Promise<Screenshot> => {
  const message = JSON.parse(
    await readFile(
      new URL(`./adapters/anthropic/recordings/${name}.json`, import.meta.url),
      'utf8',
    ),
  ) as { content: { text: string }[] };
  return screenshotSchema.parse(JSON.parse(message.content[0]?.text ?? '{}'));
};

describe('checkReading', () => {
  it('flags short rows and green cells that disagree in a picks grid', async () => {
    const issues = checkReading(await recorded('picks-grid'));
    expect(issues.map(({ code, row, column }) => ({ code, row, column }))).toEqual([
      { code: 'row-length', row: 3, column: undefined },
      { code: 'green-cells-disagree', row: undefined, column: 1 },
    ]);
    expect(issues[1]?.message).toBe('Everton v Brighton: the green cells don’t agree.');
  });

  it('passes a clean standings table and flags a broken one', async () => {
    const clean = await recorded('standings');
    expect(checkReading(clean)).toEqual([]);

    const broken: Screenshot = {
      ...clean,
      standings: [
        { rank: 1, name: 'Priya', won: 7, lost: 2, points: 21 },
        { rank: 2, name: 'Dara', won: 6, lost: 4, points: 6 },
        { rank: 3, name: 'priya', won: 8, lost: 2, points: 8 },
      ],
    };
    expect(checkReading(broken).map((issue) => issue.code)).toEqual([
      'repeated-name',
      'games-differ',
      'points-per-win-differ',
      'not-sorted',
    ]);
  });

  it('checks a table with no won-lost record by its order only (#444)', async () => {
    const clean = await recorded('standings');
    const table = (points: number[]): Screenshot => ({
      ...clean,
      standings: points.map((value, index) => ({
        rank: null,
        name: `Player ${String(index)}`,
        won: null,
        lost: null,
        points: value,
      })),
    });
    expect(checkReading(table([40, 31, 31]))).toEqual([]);
    expect(checkReading(table([31, 40])).map((issue) => issue.code)).toEqual(['not-sorted']);
  });

  it('flags unreadable cells and screenshots that are neither', async () => {
    const grid = await recorded('picks-grid');
    const unreadable: Screenshot = {
      ...grid,
      has_result_colours: false,
      picks: [
        {
          name: 'Dara',
          cells: [
            { pick: 'Home', highlighted: false },
            { pick: 'unreadable', highlighted: false },
            { pick: 'Away', highlighted: false },
          ],
        },
      ],
    };
    expect(checkReading(unreadable)).toEqual([
      { code: 'unreadable-cell', row: 0, column: 1, message: 'Dara: unreadable pick.' },
    ]);
    expect(checkReading({ ...grid, kind: 'other' })[0]?.code).toBe('not-a-league-screenshot');
  });
});

describe('imageFingerprint', () => {
  it('is the same for the same bytes only', () => {
    const a = imageFingerprint(new Uint8Array([1, 2, 3]));
    expect(a).toBe(imageFingerprint(new Uint8Array([1, 2, 3])));
    expect(a).not.toBe(imageFingerprint(new Uint8Array([1, 2, 4])));
  });
});
