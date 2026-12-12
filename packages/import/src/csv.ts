import { findTeam, nameKey } from './plan.ts';

import type { SeasonMatch, SeasonTeam } from './plan.ts';
import type { PicksCell, Screenshot } from './screenshot.ts';

/** How much of a CSV file the import takes. A season of a big pool fits well inside. */
export const CSV_LIMITS = { bytes: 256 * 1024, rows: 1000, columns: 500 } as const;

const delimiters = [',', ';', '\t'] as const;

/** The delimiter used most in the first line, outside quotes: comma, semicolon or tab. */
const delimiterOf = (text: string): string => {
  const counts = new Map<string, number>();
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && (delimiters as readonly string[]).includes(char)) {
      counts.set(char, (counts.get(char) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
};

/**
 * Reads CSV text into rows of cells (RFC 4180: quoted cells, "" inside quotes, CRLF or LF).
 * A Google Sheets or Forms export is comma separated; a sheet saved in some languages uses
 * semicolons, so the delimiter is worked out from the first line.
 */
export const parseCsv = (input: string): string[][] => {
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input;
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
};

/**
 * A column heading as a match: "Arsenal v Everton", "Arsenal vs. Everton", "Arsenal - Everton".
 * A Google Forms grid exports as "Question [Arsenal v Everton]"; a prefix like "Week 3:" is
 * dropped.
 */
const separators = new Set(['v', 'vs', 'vs.', 'versus', '-', '–', '—']);

// No regular expressions here: a heading comes from an uploaded file, and these steps take time
// in line with its length whatever it holds.
export const matchHeading = (heading: string): { home: string; away: string } | null => {
  const trimmed = heading.trim();
  const open = trimmed.endsWith(']') ? trimmed.lastIndexOf('[') : -1;
  const inner = open === -1 ? trimmed : trimmed.slice(open + 1, -1);
  const text = inner.split(':').at(-1) ?? '';
  const words = text.split(' ').filter((word) => word !== '');
  const at = words.flatMap((word, index) =>
    separators.has(word.toLocaleLowerCase('en-GB')) ? [index] : [],
  );
  if (at.length !== 1 || at[0] === undefined) return null;
  const home = words.slice(0, at[0]).join(' ');
  const away = words.slice(at[0] + 1).join(' ');
  return home && away ? { home, away } : null;
};

const namePattern = /\b(name|player|who)\b/i;

/** The column with the players' names: the first one headed Name, Player or similar. */
const nameColumn = (header: readonly string[]): number =>
  header.findIndex((heading) => namePattern.test(heading) && matchHeading(heading) === null);

/** One cell as a pick: Home, Draw or Away, a team's name, or 1, X and 2. */
const cellOf = (
  value: string,
  column: { home: string; away: string },
  teams: readonly SeasonTeam[],
): PicksCell['pick'] => {
  const key = nameKey(value);
  if (key === '') return 'blank';
  if (['home', 'h', '1', 'home win'].includes(key)) return 'Home';
  if (['away', 'a', '2', 'away win'].includes(key)) return 'Away';
  if (['draw', 'd', 'x', 'tie'].includes(key)) return 'Draw';
  if (key === nameKey(column.home)) return 'Home';
  if (key === nameKey(column.away)) return 'Away';
  const team = findTeam(value, teams);
  if (team !== null && team === findTeam(column.home, teams)) return 'Home';
  if (team !== null && team === findTeam(column.away, teams)) return 'Away';
  return 'unreadable';
};

export type CsvGrids =
  | { readonly ok: true; readonly grids: readonly Screenshot[] }
  | { readonly ok: false; readonly error: string };

/**
 * Turns a CSV of picks (a row per player, a column per match) into picks grids, one per round,
 * so the import checks and saves it like screenshots. Each match column goes to its fixture's
 * round; a column that matches no fixture stays with the column before it, so the review can
 * show it as not found.
 */
export const csvToGrids = (
  rows: readonly (readonly string[])[],
  season: { readonly teams: readonly SeasonTeam[]; readonly matches: readonly SeasonMatch[] },
): CsvGrids => {
  const [header, ...body] = rows;
  if (!header || body.length === 0) {
    return { ok: false, error: 'This file has no rows of picks under its headings.' };
  }
  const name = nameColumn(header);
  if (name === -1) {
    return { ok: false, error: 'Add a column headed “Name” with each player’s name.' };
  }
  const columns = header.flatMap((heading, index) => {
    const match = matchHeading(heading);
    return match ? [{ index, ...match }] : [];
  });
  if (columns.length === 0) {
    return {
      ok: false,
      error: 'No column is headed with a match. Head each one like “Arsenal v Everton”.',
    };
  }

  const roundOf = new Map(
    season.matches.map((match) => [`${match.homeTeamId}:${match.awayTeamId}`, match.roundNumber]),
  );
  const groups = new Map<number | null, typeof columns>();
  let last: number | null = null;
  for (const column of columns) {
    const home = findTeam(column.home, season.teams);
    const away = findTeam(column.away, season.teams);
    const round = home && away ? (roundOf.get(`${home}:${away}`) ?? null) : null;
    const key: number | null = round ?? last;
    last = key;
    groups.set(key, [...(groups.get(key) ?? []), column]);
  }

  // A player who sent the form twice: their last row counts.
  const players = new Map<string, readonly string[]>();
  const doubts: string[] = [];
  for (const row of body) {
    const written = (row[name] ?? '').trim();
    const key = nameKey(written);
    if (key === '') continue;
    if (players.has(key)) doubts.push(`${written} has more than one row. The last one is used.`);
    players.delete(key);
    players.set(key, row);
  }

  const grids = [...groups.values()].map((group): Screenshot => {
    const unread: string[] = [];
    const picks = [...players.values()].map((row) => {
      const written = (row[name] ?? '').trim();
      return {
        name: written,
        cells: group.map((column) => {
          const value = (row[column.index] ?? '').trim();
          const pick = cellOf(value, column, season.teams);
          if (pick === 'unreadable') {
            unread.push(
              `${written}: “${value}” for ${column.home} v ${column.away} is not Home, Draw or Away.`,
            );
          }
          return { pick, highlighted: false };
        }),
      };
    });
    return {
      kind: 'picks_grid',
      matches: group.map(({ home, away }) => ({ home, away })),
      has_result_colours: false,
      picks,
      standings: [],
      doubts: [...doubts, ...unread].slice(0, 20),
    };
  });
  return { ok: true, grids };
};
