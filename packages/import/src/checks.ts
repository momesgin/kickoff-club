import { createHash } from 'node:crypto';

import type { Screenshot } from './screenshot.ts';

/** Something in a reading for the admin to look at, pointing at a row or cell when it can. */
export interface ReadingIssue {
  readonly code:
    | 'not-a-league-screenshot'
    | 'row-length'
    | 'unreadable-cell'
    | 'green-cells-disagree'
    | 'repeated-name'
    | 'games-differ'
    | 'points-per-win-differ'
    | 'not-sorted';
  readonly message: string;
  /** Row index, top to bottom, from 0. */
  readonly row?: number;
  /** Column (match) index, left to right, from 0. */
  readonly column?: number;
}

const repeatedNames = (names: readonly string[]): ReadingIssue[] => {
  const seen = new Map<string, number>();
  const issues: ReadingIssue[] = [];
  names.forEach((name, row) => {
    const key = name.trim().toLocaleLowerCase('en-GB');
    if (seen.has(key)) {
      issues.push({ code: 'repeated-name', row, message: `${name} appears twice.` });
    }
    seen.set(key, row);
  });
  return issues;
};

const checkGrid = (screenshot: Screenshot): ReadingIssue[] => {
  const columns = screenshot.matches.length;
  const issues: ReadingIssue[] = repeatedNames(screenshot.picks.map((row) => row.name));

  screenshot.picks.forEach(({ name, cells }, row) => {
    if (cells.length !== columns) {
      issues.push({
        code: 'row-length',
        row,
        message: `${name} has ${String(cells.length)} picks for ${String(columns)} matches.`,
      });
    }
    cells.forEach((cell, column) => {
      if (cell.pick === 'unreadable') {
        issues.push({ code: 'unreadable-cell', row, column, message: `${name}: unreadable pick.` });
      }
    });
  });

  // On a sheet with results in, every green cell in a column is the same (right) pick, and no
  // white cell holds it. A column that breaks this has a misread cell somewhere.
  if (screenshot.has_result_colours) {
    for (let column = 0; column < columns; column += 1) {
      const right = new Set<string>();
      const wrong = new Set<string>();
      for (const { cells } of screenshot.picks) {
        const cell = cells[column];
        if (!cell || cell.pick === 'blank' || cell.pick === 'unreadable') continue;
        (cell.highlighted ? right : wrong).add(cell.pick);
      }
      if (right.size > 1 || [...right].some((pick) => wrong.has(pick))) {
        const match = screenshot.matches[column];
        issues.push({
          code: 'green-cells-disagree',
          column,
          message: `${match ? `${match.home} v ${match.away}` : `Match ${String(column + 1)}`}: the green cells don’t agree.`,
        });
      }
    }
  }
  return issues;
};

const checkStandings = (screenshot: Screenshot): ReadingIssue[] => {
  const rows = screenshot.standings;
  const issues = repeatedNames(rows.map((row) => row.name));
  const records = rows.flatMap(({ won, lost, points }) =>
    won === null || lost === null ? [] : [{ won, lost, points }],
  );
  const games = new Set(records.map((row) => row.won + row.lost));
  if (games.size > 1) {
    issues.push({
      code: 'games-differ',
      message: `Players have played different numbers of games: ${[...games].sort((a, b) => a - b).join(', ')}.`,
    });
  }
  // Points per win changed during Mo's league's season, so it only has to hold within one table.
  const perWin = new Set(records.filter((row) => row.won > 0).map((row) => row.points / row.won));
  if (perWin.size > 1) {
    issues.push({
      code: 'points-per-win-differ',
      message: 'Points per win aren’t the same for everyone.',
    });
  }
  if (rows.some((row, index) => index > 0 && row.points > (rows[index - 1]?.points ?? 0))) {
    issues.push({ code: 'not-sorted', message: 'The table isn’t sorted by points.' });
  }
  return issues;
};

/**
 * Checks a reading against itself, the cheap way to catch most misreads (in Mo's test, these
 * caught nearly every error). Results are never taken from the green cells: they come from the
 * fixtures feed, and the green only flags cells to look at.
 */
export const checkReading = (screenshot: Screenshot): readonly ReadingIssue[] => {
  if (screenshot.kind === 'picks_grid') return checkGrid(screenshot);
  if (screenshot.kind === 'standings') return checkStandings(screenshot);
  return [
    { code: 'not-a-league-screenshot', message: 'This doesn’t look like a picks grid or a table.' },
  ];
};

/** A fingerprint of the image bytes, to spot the same screenshot uploaded twice. */
export const imageFingerprint = (data: Uint8Array): string =>
  createHash('sha256').update(data).digest('hex');
