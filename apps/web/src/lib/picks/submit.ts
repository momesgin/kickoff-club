import { checkSealedPick, QUICKNET, roundWindow, SealedPickError } from '@kickoff/core';
import {
  consumeRequestLimit,
  listPlayerPools,
  listRoundMatches,
  saveSealedPicks,
  type Database,
} from '@kickoff/db';

import { submitPicksSchema } from './validate.ts';

import type { DrandChain } from '@kickoff/core';
import type { SavePicksResult } from '@kickoff/db';

export type SubmitPicksResult = SavePicksResult | { readonly status: 'rate-limited' };

/**
 * At most this many saves a minute per person. My picks saves as the player taps, batching taps
 * close together, so this leaves room for changing your mind a few times.
 */
export const SUBMIT_LIMIT = { limit: 30, windowMs: 60_000 } as const;

/**
 * Checks and stores a player's sealed picks. A server action is a public endpoint, so everything
 * the browser sent is checked again here: the shape, that the membership is the caller's own,
 * the rate limit, the deadline, and that every pick is sealed to quicknet at the deadline's round.
 */
export const submitPicks = async (
  db: Database,
  userId: string,
  input: unknown,
  now: Date,
  chain: DrandChain = QUICKNET,
): Promise<SubmitPicksResult> => {
  const parsed = submitPicksSchema.safeParse(input);
  if (!parsed.success)
    return { status: 'invalid', reason: 'The picks were not in the right shape.' };
  const { membershipId, roundId, picks } = parsed.data;

  const mine = await listPlayerPools(db, userId);
  if (!mine.some((pool) => pool.membershipId === membershipId)) {
    return { status: 'invalid', reason: 'That pool isn’t one of yours.' };
  }

  if (!(await consumeRequestLimit(db, `submit-picks:${userId}`, SUBMIT_LIMIT, now))) {
    return { status: 'rate-limited' };
  }

  const window = roundWindow(await listRoundMatches(db, roundId), now);
  if (window.state !== 'open') return { status: 'locked' };

  const sealed: { matchId: string; ciphertext: string; drandRound: number }[] = [];
  for (const pick of picks) {
    try {
      const drandRound = checkSealedPick(chain, pick.ciphertext, window.deadline);
      sealed.push({ ...pick, drandRound });
    } catch (error) {
      if (!(error instanceof SealedPickError)) throw error;
      return { status: 'invalid', reason: error.message };
    }
  }

  return saveSealedPicks(db, { membershipId, roundId, picks: sealed, now });
};
