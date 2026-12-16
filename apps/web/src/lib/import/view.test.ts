// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { sampleGrid, sampleTable } from './testing.ts';
import { parseReading, readingDetail, readingRow } from './view.ts';

describe('readingRow', () => {
  it('sums up a clean grid and a clean table', () => {
    expect(readingRow('a', sampleGrid())).toEqual({
      id: 'a',
      title: 'Picks grid · 2 matches',
      detail: '3 players',
      status: 'read',
    });
    expect(readingRow('b', sampleTable())).toEqual({
      id: 'b',
      title: 'Table · 2 players',
      detail: 'After 20 games',
      status: 'read',
    });
  });

  it('says when a grid came from a CSV file', () => {
    expect(readingRow('a', sampleGrid(), { fromCsv: true }).detail).toBe(
      'From a CSV file · 3 players',
    );
  });

  it('leaves out the games for a table with no record, as a CSV table has (#444)', () => {
    const table = sampleTable();
    const bare = {
      ...table,
      standings: table.standings.map((row) => ({ ...row, rank: null, won: null, lost: null })),
    };
    expect(readingRow('b', bare, { fromCsv: true }).detail).toBe('From a CSV file');
    const detail = readingDetail('b', bare);
    expect(detail.data?.kind === 'standings' && detail.data.rows[0]).toMatchObject({
      rank: '',
      record: '',
      points: 15,
    });
  });

  it('asks for a check when the reading disagrees with itself', () => {
    const grid = sampleGrid();
    const jo = grid.picks[2];
    if (!jo) throw new Error('sample has three players');
    const misread = {
      ...grid,
      picks: [
        ...grid.picks.slice(0, 2),
        { ...jo, cells: [{ pick: 'unreadable' as const, highlighted: false }] },
      ],
    };
    expect(readingRow('a', misread)).toMatchObject({
      detail: '3 players · 2 things to check',
      status: 'check',
    });
  });

  it('flags anything that is not a league screenshot, or no longer parses', () => {
    expect(readingRow('a', { ...sampleTable(), kind: 'other' }).title).toBe(
      'Not a league screenshot',
    );
    expect(readingRow('a', parseReading({ kind: 'nonsense' }))).toMatchObject({ status: 'check' });
  });
});

describe('readingDetail', () => {
  it('marks the misread cell, its row and a column whose colours disagree', () => {
    const grid = sampleGrid();
    const [robin, sam, jo] = grid.picks;
    if (!robin || !sam || !jo) throw new Error('sample has three players');
    const detail = readingDetail('a', {
      ...grid,
      picks: [
        robin,
        // Green on Away where Robin's Away is white: column 2 disagrees.
        {
          ...sam,
          cells: [
            { pick: 'unreadable', highlighted: false },
            { pick: 'Away', highlighted: true },
          ],
        },
        { ...jo, cells: [{ pick: 'Away', highlighted: false }] },
      ],
    });
    if (detail.data?.kind !== 'picks_grid') throw new Error('expected a grid');
    const [first, second, third] = detail.data.rows;
    expect(second?.cells.map((cell) => [cell.text, cell.flagged])).toEqual([
      ['?', true],
      ['A', true],
    ]);
    expect(first?.cells.map((cell) => cell.flagged)).toEqual([false, true]);
    expect(third?.flagged).toBe(true);
    expect(detail.notes).toHaveLength(3);
  });

  it('lays out a table with records', () => {
    const detail = readingDetail('b', sampleTable());
    expect(detail.data).toEqual({
      kind: 'standings',
      rows: [
        { key: '0', rank: '1', name: 'Sam', record: '15-5', points: 15, flagged: false },
        { key: '1', rank: '2', name: 'Robin', record: '12-8', points: 12, flagged: false },
      ],
    });
  });
});
