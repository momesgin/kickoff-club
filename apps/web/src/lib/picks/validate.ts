import { z } from 'zod';

const uuid = z.uuid();

/** What the browser sends when submitting: sealed picks only, never a plain side. */
export const submitPicksSchema = z.object({
  membershipId: uuid,
  roundId: uuid,
  picks: z
    .array(
      z.object({
        matchId: uuid,
        // A sealed pick is about 600 characters; anything far bigger isn't one of ours.
        ciphertext: z.string().min(1).max(4_000),
      }),
    )
    .min(1)
    .max(40),
});

export type SubmitPicksInput = z.infer<typeof submitPicksSchema>;
