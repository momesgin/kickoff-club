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

const scoreSchema = z.object({
  home: z.number().int().nonnegative().nullable(),
  away: z.number().int().nonnegative().nullable(),
});

/** A team of a match. Both fields are null for a knockout match until the draw names its teams. */
const matchTeamSchema = z.object({
  id: z
    .number()
    .int()
    .nullish()
    .transform((id) => id ?? null),
  tla: z
    .string()
    .min(1)
    .nullish()
    .transform((tla) => tla ?? null),
});

const matchSchema = z.object({
  id: z.number().int(),
  utcDate: z.iso.datetime(),
  status: matchStatusSchema,
  // A league's round number. Cup knockout matches may have none; their stage says where they are.
  matchday: z.number().int().positive().nullish(),
  // e.g. REGULAR_SEASON, LEAGUE_STAGE, LAST_16, FINAL.
  stage: z.string().min(1),
  season: z.object({ id: z.number().int() }),
  homeTeam: matchTeamSchema,
  awayTeam: matchTeamSchema,
  score: z.object({
    // The live score while the match is played, the final one after. Null before kickoff. After
    // extra time it includes the extra-time goals.
    fullTime: scoreSchema,
    // The score after 90 minutes, only sent for a match that went to extra time.
    regularTime: scoreSchema.nullish(),
  }),
});

export const matchesSchema = z.object({ matches: z.array(matchSchema) });

export type FootballDataMatchStatus = z.infer<typeof matchStatusSchema>;
