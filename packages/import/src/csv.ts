import { z } from 'zod';

import { findTeam, nameKey } from './plan.ts';

import type { SeasonMatch, SeasonTeam } from './plan.ts';
import type { PicksCell, Screenshot } from './screenshot.ts';

/**
 * How much of a CSV file the import takes. A season of a big pool fits inside; the text goes to
 * Claude, so the size also caps what one file can cost.
 */
export const CSV_LIMITS = { bytes: 100 * 1024, rows: 1000, columns: 500 } as const;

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

const quote = (cell: string) =>
  ['"', ',', '\n', '\r'].some((char) => cell.includes(char))
    ? `"${cell.replaceAll('"', '""')}"`
    : cell;

/**
 * Parsed rows back as plain CSV text, without empty columns: what is sent to the reader. Empty
 * columns are common in form exports, and leaving them out sends fewer tokens.
 */
export const tidyCsv = (rows: readonly (readonly string[])[]): string => {
  const width = Math.max(0, ...rows.map((row) => row.length));
  const kept = Array.from({ length: width }, (_, index) => index).filter((index) =>
    rows.some((row) => (row[index] ?? '').trim() !== ''),
  );
  return rows
    .map((row) => kept.map((index) => quote((row[index] ?? '').trim())).join(','))
    .join('\n');
};

/** One pick as the reader writes it: Home, Draw, Away, blank, or a value it couldn't read. */
const letterSchema = z.enum(['H', 'D', 'A', '-', '?']);

/**
 * A CSV as read by Claude (#45), in one shape whatever the file's layout: a list of picks (the
 * matches, and a row per player with a letter per match; letters keep a season's worth short),
 * or a standings table (a row per player with their points, #444).
 */
export const csvSheetSchema = z.object({
  kind: z.enum(['picks', 'standings', 'other']),
  /** Picks only: every match in the file, in the file's order, team names as written. */
  matches: z.array(z.object({ home: z.string(), away: z.string() })),
  /** Picks only: a row per player, one letter per match, in the same order as matches. */
  players: z.array(z.object({ name: z.string(), picks: z.array(letterSchema) })),
  /** Standings only: a row per player, top to bottom, with their total points. */
  standings: z.array(z.object({ name: z.string(), points: z.int() })),
  /** Anything odd: picks it couldn't read, players listed twice, columns it skipped. */
  doubts: z.array(z.string()),
});

export type CsvSheet = z.infer<typeof csvSheetSchema>;

const pickOf: Readonly<Record<z.infer<typeof letterSchema>, PicksCell['pick']>> = {
  H: 'Home',
  D: 'Draw',
  A: 'Away',
  '-': 'blank',
  '?': 'unreadable',
};

export type CsvReadings =
  | { readonly ok: true; readonly readings: readonly Screenshot[] }
  | { readonly ok: false; readonly error: string };

/**
 * Turns a read CSV into readings the import checks and saves like screenshots: a standings table
 * as one table, or picks as one picks grid per round. Each match goes to its fixture's round; a
 * match that matches no fixture stays with the one before it, so the review can show it as not
 * found.
 */
export const sheetToReadings = (
  sheet: CsvSheet,
  season: {
    readonly teams: readonly SeasonTeam[];
    readonly matches: readonly Pick<SeasonMatch, 'roundNumber' | 'homeTeamId' | 'awayTeamId'>[];
  },
): CsvReadings => {
  if (sheet.kind === 'standings' && sheet.standings.length > 0) {
    return {
      ok: true,
      readings: [
        {
          kind: 'standings',
          matches: [],
          has_result_colours: false,
          picks: [],
          standings: sheet.standings.map(({ name, points }) => ({
            rank: null,
            name: name.trim(),
            won: null,
            lost: null,
            points,
          })),
          doubts: sheet.doubts.slice(0, 20),
        },
      ],
    };
  }
  if (sheet.kind !== 'picks' || sheet.matches.length === 0 || sheet.players.length === 0) {
    return { ok: false, error: 'This file doesn’t look like a list of picks or a table.' };
  }

  const roundOf = new Map(
    season.matches.map((match) => [`${match.homeTeamId}:${match.awayTeamId}`, match.roundNumber]),
  );
  const groups = new Map<number | null, { index: number; home: string; away: string }[]>();
  let last: number | null = null;
  for (const [index, { home, away }] of sheet.matches.entries()) {
    const homeId = findTeam(home, season.teams);
    const awayId = findTeam(away, season.teams);
    const round = homeId && awayId ? (roundOf.get(`${homeId}:${awayId}`) ?? null) : null;
    const key: number | null = round ?? last;
    last = key;
    groups.set(key, [...(groups.get(key) ?? []), { index, home, away }]);
  }

  // A player listed twice, as when someone sent the form twice: their last row counts.
  const players = new Map<string, CsvSheet['players'][number]>();
  const doubts = [...sheet.doubts];
  for (const player of sheet.players) {
    const key = nameKey(player.name);
    if (key === '') continue;
    if (players.has(key))
      doubts.push(`${player.name} has more than one row. The last one is used.`);
    players.delete(key);
    players.set(key, player);
  }

  const grids = [...groups.values()].map((group): Screenshot => ({
    kind: 'picks_grid',
    matches: group.map(({ home, away }) => ({ home, away })),
    has_result_colours: false,
    picks: [...players.values()].map(({ name, picks }) => ({
      name: name.trim(),
      cells: group.map(({ index }) => ({
        pick: pickOf[picks[index] ?? '-'],
        highlighted: false,
      })),
    })),
    standings: [],
    doubts: doubts.slice(0, 20),
  }));
  return { ok: true, readings: grids };
};
