import { roundAt, type DrandChain } from './chain.ts';
import {
  decodePick,
  encodePick,
  SealedPickError,
  type PickPart,
  type PickPayload,
} from './payload.ts';
import { readSealedHeader, type Timelock } from './timelock.ts';

export interface SealedPick {
  /** Armored age ciphertext: the only thing the server stores before the deadline. */
  readonly ciphertext: string;
  readonly drandRound: number;
}

/** Seals one part of a pick (the tap or the score) in the browser so it opens at the round's deadline and not a moment before. */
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
 * Opens one part of a pick after the deadline and checks it belongs to the row and the column it
 * was stored in, so a sealed part copied from another player, another match or the other part is
 * rejected instead of counted.
 *
 * @throws TooEarlyError before the deadline's round is published.
 * @throws SealedPickError if the pick was tampered with or belongs to another row.
 */
export async function openPick(
  timelock: Timelock,
  ciphertext: string,
  row: { readonly userId: string; readonly matchId: string; readonly part: PickPart['part'] },
): Promise<PickPart> {
  const pick = decodePick(await timelock.open(ciphertext));
  if (pick.userId !== row.userId || pick.matchId !== row.matchId) {
    throw new SealedPickError('The sealed pick belongs to a different player or match.');
  }
  if (pick.part !== row.part) {
    throw new SealedPickError('The sealed pick belongs to the other part of the pick.');
  }
  return pick.part === 'tap'
    ? { part: 'tap', tap: pick.tap }
    : { part: 'score', score: pick.score };
}
