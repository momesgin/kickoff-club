import { consumeRequestLimit, createPool, type Database } from '@kickoff/db';
import { z } from 'zod';

import { MAX_POINTS } from './rules.ts';

/** Optional free text: trimmed, and an empty box counts as left out. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => (text === '' ? undefined : text))
    .optional();

/** What the Create a pool form sends. A server action is public, so all of it is checked here. */
export const createPoolSchema = z.object({
  seasonId: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1, 'Give the league a name.')
    .max(40, 'Keep the name to 40 characters.'),
  description: optionalText(120),
  prizeNote: optionalText(120),
  // Every new league uses score picks (#467).
  pickStyle: z.literal('score'),
  pointsPerCorrectPick: z.int().min(1).max(MAX_POINTS),
  startFrom: z.enum(['season', 'next']),
});

export type CreatePoolFormInput = z.input<typeof createPoolSchema>;

/** Why a league can't be called EPL or Premier League (#450). */
export const COMPETITION_NAME =
  'That name belongs to a league that Kickoff Club runs. Pick another one.';

/** A few pools a day per person: plenty for real use, and no flood of junk pools. */
export const CREATE_LIMIT = { limit: 5, windowMs: 24 * 60 * 60 * 1000 } as const;

export type CreatePoolForResult =
  | { readonly status: 'created'; readonly poolId: string }
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'season-closed' }
  | { readonly status: 'rate-limited' };

/** Checks the form and creates the pool with the caller as its admin. */
export const createPoolFor = async (
  db: Database,
  userId: string,
  input: unknown,
  now: Date,
): Promise<CreatePoolForResult> => {
  const parsed = createPoolSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: 'invalid',
      reason: parsed.error.issues[0]?.message ?? 'Something in the form isn’t right.',
    };
  }
  if (!(await consumeRequestLimit(db, `create-pool:${userId}`, CREATE_LIMIT, now))) {
    return { status: 'rate-limited' };
  }
  const result = await createPool(db, { ...parsed.data, adminId: userId, now });
  return result.status === 'name-taken' ? { status: 'invalid', reason: COMPETITION_NAME } : result;
};
