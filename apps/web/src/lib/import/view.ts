import { checkReading, screenshotSchema } from '@kickoff/import';

import type { ReadingIssue, Screenshot } from '@kickoff/import';

/** A reading as a row on the import page (Penpot `list / file-row`). */
export interface ReadingRow {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly status: 'read' | 'check';
}

const count = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

/** A saved reading checked against today's schema; null if it no longer fits. */
export const parseReading = (stored: unknown): Screenshot | null => {
  const parsed = screenshotSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
};

/**
 * What a reading turned out to be, in a line or two. The matchweek isn't known yet: that comes
 * from matching the teams to the fixtures, when the import is reviewed as a whole. Anything that
 * may be read wrong shows there too (#675), so only a file that can't be used says to check it.
 */
export const readingRow = (
  id: string,
  screenshot: Screenshot | null,
  { fromCsv = false }: { readonly fromCsv?: boolean } = {},
): ReadingRow => {
  if (!screenshot || screenshot.kind === 'other') {
    return {
      id,
      title: 'Not a league screenshot',
      detail: 'Remove it, or try a clearer image.',
      status: 'check',
    };
  }
  if (screenshot.kind === 'picks_grid') {
    return {
      id,
      title: `Picks grid · ${count(screenshot.matches.length, 'match', 'matches')}`,
      detail: [
        ...(fromCsv ? ['From a CSV file'] : []),
        count(screenshot.picks.length, 'player'),
      ].join(' · '),
      status: 'read',
    };
  }
  const first = screenshot.standings[0];
  const won = first?.won ?? null;
  const lost = first?.lost ?? null;
  const games = won !== null && lost !== null ? [`After ${count(won + lost, 'game')}`] : [];
  return {
    id,
    title: `Table · ${count(screenshot.standings.length, 'player')}`,
    detail: [...(fromCsv ? ['From a CSV file'] : []), ...games].join(' · '),
    status: 'read',
  };
};

const cellText = { Home: 'H', Away: 'A', Draw: 'D', blank: '–', unreadable: '?' } as const;
const cellLabel = {
  Home: 'Home',
  Away: 'Away',
  Draw: 'Draw',
  blank: 'No pick',
  unreadable: 'Unreadable',
} as const;

export interface GridView {
  readonly kind: 'picks_grid';
  readonly columns: readonly {
    readonly key: string;
    readonly home: string;
    readonly away: string;
  }[];
  readonly rows: readonly {
    readonly key: string;
    readonly name: string;
    readonly flagged: boolean;
    readonly cells: readonly {
      readonly key: string;
      readonly text: string;
      readonly label: string;
      /** The old sheet coloured it as right. */
      readonly marked: boolean;
      readonly flagged: boolean;
    }[];
  }[];
}

export interface TableView {
  readonly kind: 'standings';
  readonly rows: readonly {
    readonly key: string;
    readonly rank: string;
    readonly name: string;
    readonly record: string;
    readonly points: number;
    readonly flagged: boolean;
  }[];
}

export interface ReadingDetail {
  readonly row: ReadingRow;
  /** What doesn't add up, then what the reader itself wasn't sure of. */
  readonly notes: readonly { readonly key: string; readonly text: string }[];
  readonly data: GridView | TableView | null;
}

const notesOf = (issues: readonly ReadingIssue[], doubts: readonly string[]) =>
  [...issues.map((issue) => issue.message), ...doubts].map((text, index) => ({
    key: String(index),
    text,
  }));

/**
 * What may be read wrong in the readings an import uses, for the "Check the import" page (#675):
 * the tables, or the picks grids when there is no table. Each note names its reading when there
 * is more than one. Unreadable picks are left out: that page counts them itself.
 */
export const readingNotes = (
  screenshots: readonly (Screenshot | null)[],
  source: 'table' | 'picks' | 'none',
): readonly string[] => {
  const kind = source === 'table' ? 'standings' : 'picks_grid';
  const used = screenshots.flatMap((screenshot) =>
    screenshot?.kind === kind && source !== 'none' ? [screenshot] : [],
  );
  const notes = used.flatMap((screenshot) => {
    const prefix = used.length > 1 ? `${readingRow('', screenshot).title}: ` : '';
    const issues = checkReading(screenshot).filter((issue) => issue.code !== 'unreadable-cell');
    return notesOf(issues, screenshot.doubts).map((note) => prefix + note.text);
  });
  return [...new Set(notes)];
};

/** What was read from one file, with the rows and cells to look at marked. */
export const readingDetail = (
  id: string,
  screenshot: Screenshot | null,
  options: { readonly fromCsv?: boolean } = {},
): ReadingDetail => {
  const row = readingRow(id, screenshot, options);
  if (!screenshot || screenshot.kind === 'other') {
    return { row, notes: notesOf([], screenshot?.doubts ?? []), data: null };
  }
  const issues = checkReading(screenshot);
  // A whole row only for row problems (a short row, a repeated name); a misread cell alone.
  const flaggedRows = new Set(
    issues.flatMap((issue) =>
      issue.row !== undefined && issue.column === undefined ? [issue.row] : [],
    ),
  );
  const flaggedColumns = new Set(
    issues.flatMap((issue) =>
      issue.column !== undefined && issue.row === undefined ? [issue.column] : [],
    ),
  );
  const flaggedCells = new Set(
    issues.flatMap((issue) =>
      issue.row !== undefined && issue.column !== undefined
        ? [`${String(issue.row)}:${String(issue.column)}`]
        : [],
    ),
  );
  const base = { row, notes: notesOf(issues, screenshot.doubts) };

  if (screenshot.kind === 'picks_grid') {
    return {
      ...base,
      data: {
        kind: 'picks_grid',
        columns: screenshot.matches.map((match, c) => ({ key: String(c), ...match })),
        rows: screenshot.picks.map(({ name, cells }, r) => ({
          key: String(r),
          name,
          flagged: flaggedRows.has(r),
          cells: cells.map((cell, c) => ({
            key: String(c),
            text: cellText[cell.pick],
            label: cellLabel[cell.pick],
            marked: cell.highlighted,
            flagged: flaggedColumns.has(c) || flaggedCells.has(`${String(r)}:${String(c)}`),
          })),
        })),
      },
    };
  }
  return {
    ...base,
    data: {
      kind: 'standings',
      rows: screenshot.standings.map((standing, r) => ({
        key: String(r),
        rank: standing.rank === null ? '' : String(standing.rank),
        name: standing.name,
        record:
          standing.won === null || standing.lost === null
            ? ''
            : `${String(standing.won)}-${String(standing.lost)}`,
        points: standing.points,
        flagged: flaggedRows.has(r),
      })),
    },
  };
};
