import { z } from 'zod';

/** One cell of a picks grid, copied as shown. Green means the old sheet marked it correct. */
const cellSchema = z.object({
  pick: z.enum(['Home', 'Away', 'Draw', 'blank', 'unreadable']),
  highlighted: z.boolean(),
});

/**
 * What one league screenshot says, read as-is: a picks grid (a row per player, a column per
 * match) or a standings table. Nothing is corrected here; the checks and the admin do that.
 * Every field is always present, so the model's output can be held to the schema exactly.
 */
export const screenshotSchema = z.object({
  kind: z.enum(['picks_grid', 'standings', 'other']),
  /** Picks grid only: the matches, left to right, team names as written. */
  matches: z.array(z.object({ home: z.string(), away: z.string() })),
  /** Picks grid only: whether any cell is green (the sheet had results in). */
  has_result_colours: z.boolean(),
  /** Picks grid only: a row per player, top to bottom. */
  picks: z.array(z.object({ name: z.string(), cells: z.array(cellSchema) })),
  /** Standings only: a row per player, top to bottom. */
  standings: z.array(
    z.object({
      rank: z.int().nullable(),
      name: z.string(),
      /** Null when the table shows no won-lost record. */
      won: z.int().nullable(),
      lost: z.int().nullable(),
      points: z.int(),
    }),
  ),
  /** Anything odd the reader noticed: cropped columns, unreadable cells, repeated rows. */
  doubts: z.array(z.string()),
});

export type Screenshot = z.infer<typeof screenshotSchema>;
export type PicksCell = Screenshot['picks'][number]['cells'][number];
export type StandingsRow = Screenshot['standings'][number];
