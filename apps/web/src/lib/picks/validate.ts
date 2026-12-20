import { z } from 'zod';

const uuid = z.uuid();

/**
 * What the browser sends when submitting: sealed parts of picks only (the tap or the score),
 * never a plain tap or score.
 */
export const submitPicksSchema = z.object({
  membershipId: uuid,
  roundId: uuid,
  picks: z
    .array(
      z.object({
        matchId: uuid,
        part: z.enum(['tap', 'score']),
        // A sealed pick is about 600 characters; anything far bigger isn't one of ours.
        ciphertext: z.string().min(1).max(4_000),
      }),
    )
    .min(1)
    // A tap and a score for each match of a full round, with room to spare.
    .max(80),
});

export type SubmitPicksInput = z.infer<typeof submitPicksSchema>;

/** What the browser sends to take picks back before the deadline (#484): match ids only. */
export const clearPicksSchema = z.object({
  membershipId: uuid,
  roundId: uuid,
  // Every match of a full round, with room to spare.
  matchIds: z.array(uuid).min(1).max(40),
});

export type ClearPicksInput = z.infer<typeof clearPicksSchema>;
