import { checkSealedPick, QUICKNET, roundWindow, SealedPickError } from '@kickoff/core';
import {
  clearSealedPicks,
  consumeRequestLimit,
  findCurrentRound,
  type SealedPartInput,
  listPlayerPools,
  listSeasonRounds,
  saveSealedPicks,
  type Database,
  type SavePicksResult,
} from '@kickoff/db';

import { clearPicksSchema, submitPicksSchema } from './validate.ts';

import type { DrandChain } from '@kickoff/core';

export type SubmitPicksResult = SavePicksResult | { readonly status: 'rate-limited' };

/**
 * At most this many saves a minute per person. My picks saves as the player taps, batching taps
 * close together, so this leaves room for changing your mind a few times.
 */
export const SUBMIT_LIMIT = { limit: 30, windowMs: 60_000 } as const;

/**
 * Checks and stores a player's sealed taps and scores. A server action is a public endpoint, so everything
 * the browser sent is checked again here: the shape, that the membership is the caller’s own,
 * the rate limit, the deadline, and that every pick is sealed to quicknet at the deadline's round.
 *
 * Only the round My picks shows can be picked. The first saved pick of a round fixes the latest it
 * can close (#641), so a player must not be able to do that for a round weeks away.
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
  const league = mine.find((pool) => pool.membershipId === membershipId);
  if (!league) {
    return { status: 'invalid', reason: 'That league isn’t one of yours.' };
  }

  if (!(await consumeRequestLimit(db, `submit-picks:${userId}`, SUBMIT_LIMIT, now))) {
    return { status: 'rate-limited' };
  }

  const current = await findCurrentRound(db, league.seasonId, now);
  if (current?.id !== roundId) {
    // The next round takes over on My picks at the deadline, so a page left open asks for the old
    // one: that is too late, not a mistake.
    const asked = (await listSeasonRounds(db, league.seasonId)).find(({ id }) => id === roundId);
    return asked && roundWindow(asked.matches, now, asked).state === 'locked'
      ? { status: 'locked' }
      : { status: 'invalid', reason: 'That round can’t be picked yet.' };
  }
  const { window } = current;
  if (window.state !== 'open') return { status: 'locked' };

  const sealed: SealedPartInput[] = [];
  for (const pick of picks) {
    try {
      const drandRound = checkSealedPick(chain, pick.ciphertext, window.deadline);
      sealed.push({ ...pick, drandRound });
    } catch (error) {
      if (!(error instanceof SealedPickError)) throw error;
      return { status: 'invalid', reason: error.message };
    }
  }

  return saveSealedPicks(db, { userId, roundId, picks: sealed, deadline: window.deadline, now });
};

/**
 * Takes back a player's picks for some matches (#484): the tap and the score both go. Checked
 * like a save, with the same rate limit: the shape, that the membership is the caller’s own and
 * that the round is still open. The database query checks the matches and the deadline again.
 */
export const clearPicks = async (
  db: Database,
  userId: string,
  input: unknown,
  now: Date,
): Promise<SubmitPicksResult> => {
  const parsed = clearPicksSchema.safeParse(input);
  if (!parsed.success)
    return { status: 'invalid', reason: 'The picks to clear were not in the right shape.' };
  const { membershipId, roundId, matchIds } = parsed.data;

  const mine = await listPlayerPools(db, userId);
  if (!mine.some((pool) => pool.membershipId === membershipId)) {
    return { status: 'invalid', reason: 'That league isn’t one of yours.' };
  }

  if (!(await consumeRequestLimit(db, `submit-picks:${userId}`, SUBMIT_LIMIT, now))) {
    return { status: 'rate-limited' };
  }

  return clearSealedPicks(db, { userId, roundId, matchIds, now });
};
