import { roundAt, type DrandChain } from './chain.ts';
import { decodePick, encodePick, SealedPickError, type PickPayload } from './payload.ts';
import { readSealedHeader, type Timelock } from './timelock.ts';

import type { Side } from '../scoring/types.ts';

export interface SealedPick {
  /** Armored age ciphertext: the only thing the server stores before the deadline. */
  readonly ciphertext: string;
  readonly drandRound: number;
}

/** Seals a pick in the browser so it opens at the round's deadline and not a moment before. */
export async function sealPick(
  timelock: Timelock,
  chain: DrandChain,
  pick: PickPayload,
  deadline: Date,
): Promise<SealedPick> {
  const drandRound = roundAt(chain, deadline);
  const ciphertext = await timelock.seal(drandRound, encodePick(pick));
  return { ciphertext, drandRound };
}

/**
 * Server-side check before storing a sealed pick: it must be sealed to our chain and to exactly
 * the round of the deadline. A pick sealed earlier would open before kickoff; one sealed later
 * would hold up the reveal for everyone.
 */
export function checkSealedPick(chain: DrandChain, ciphertext: string, deadline: Date): number {
  let header: { round: number; chainHash: string };
  try {
    header = readSealedHeader(ciphertext);
  } catch (error) {
    throw new SealedPickError(error instanceof Error ? error.message : 'Unreadable sealed pick.');
  }
  if (header.chainHash !== chain.hash) {
    throw new SealedPickError('The pick is sealed to a different drand network.');
  }
  const expected = roundAt(chain, deadline);
  if (header.round !== expected) {
    throw new SealedPickError(
      `The pick is sealed to round ${String(header.round)}, not the deadline's round ${String(expected)}.`,
    );
  }
  return header.round;
}

/**
 * Opens a pick after the deadline and checks it belongs to the row it was stored in, so a sealed
 * pick copied from another player or another match is rejected instead of counted.
 *
 * @throws TooEarlyError before the deadline's round is published.
 * @throws SealedPickError if the pick was tampered with or belongs to another row.
 */
export async function openPick(
  timelock: Timelock,
  ciphertext: string,
  row: Pick<PickPayload, 'membershipId' | 'matchId'>,
): Promise<Side> {
  const pick = decodePick(await timelock.open(ciphertext));
  if (pick.membershipId !== row.membershipId || pick.matchId !== row.matchId) {
    throw new SealedPickError('The sealed pick belongs to a different player or match.');
  }
  return pick.side;
}
