import { z } from 'zod';

// Only the fields we use. Zod drops the rest, and fails loudly if one we rely on changes shape,
// so the sync stops with a clear error instead of writing bad data.

const isoDate = z.iso.date();

export const competitionSchema = z.object({
  code: z.string(),
  currentSeason: z.object({
    id: z.number().int(),
    startDate: isoDate,
    endDate: isoDate,
  }),
});

const teamSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  shortName: z.string().min(1),
  tla: z.string().min(1),
});

export const teamsSchema = z.object({
  season: z.object({ id: z.number().int() }),
  teams: z.array(teamSchema),
});

/** Every status the API documents. A new one fails the sync rather than being guessed at. */
export const matchStatusSchema = z.enum([
  'SCHEDULED',
  'TIMED',
  'IN_PLAY',
  'PAUSED',
  'FINISHED',
  'SUSPENDED',
  'POSTPONED',
  'CANCELLED',
  'AWARDED',
]);

/**
 * A clock value such as `minute` or `injuryTime`. The API doesn't promise these on every plan,
 * and has sent numbers as strings before, so anything else becomes null instead of failing the
 * sync: the minute is nice to have, the score is what matters.
 */
const clockNumber = z
  .unknown()
  .optional()
  .transform((value) => {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null;
  });

/** Only used to match a live scores source's matches to ours, so a missing name isn't an error. */
const teamName = z.string().min(1).optional().catch(undefined);

const matchSchema = z.object({
  id: z.number().int(),
  utcDate: z.iso.datetime(),
  status: matchStatusSchema,
  matchday: z.number().int().positive(),
  season: z.object({ id: z.number().int() }),
  homeTeam: z.object({ id: z.number().int(), tla: z.string().min(1), name: teamName }),
  awayTeam: z.object({ id: z.number().int(), tla: z.string().min(1), name: teamName }),
  /** The match minute while it's played, e.g. 45 during first-half added time. */
  minute: clockNumber,
  /** Added minutes played past `minute`, e.g. 2 for 45+2. */
  injuryTime: clockNumber,
  score: z.object({
    // The live score while the match is played, the final one after. Null before kickoff.
    fullTime: z.object({
      home: z.number().int().nonnegative().nullable(),
      away: z.number().int().nonnegative().nullable(),
    }),
  }),
});

export const matchesSchema = z.object({ matches: z.array(matchSchema) });

export type FootballDataMatchStatus = z.infer<typeof matchStatusSchema>;
