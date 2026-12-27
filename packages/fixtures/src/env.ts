import { z } from 'zod';

const syncEnvSchema = z.object({
  FOOTBALL_DATA_API_KEY: z.string().min(1, 'FOOTBALL_DATA_API_KEY is required'),
  /** Optional. With it, live scores come from Big Balls, which is faster (#603). */
  BIGBALLS_API_KEY: z
    .string()
    .trim()
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
});

export type SyncEnv = z.infer<typeof syncEnvSchema>;

/** Reads and validates the fixtures provider's settings, so a missing key fails at startup. */
export const loadSyncEnv = (source: Record<string, string | undefined> = process.env): SyncEnv => {
  const result = syncEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid fixtures environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
};
