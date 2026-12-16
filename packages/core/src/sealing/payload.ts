import type { Side } from '../scoring/types.ts';

/**
 * What one sealed pick says. The ids bind the pick to its row, so it can't be moved or copied. A
 * pick belongs to the player, not to a pool, and counts in every pool they are in (#445).
 */
export interface PickPayload {
  readonly userId: string;
  readonly matchId: string;
  readonly side: Side;
}

const CODE: Readonly<Record<Side, string>> = { home: 'h', draw: 'd', away: 'a' };
const SIDE: Readonly<Record<string, Side>> = { h: 'home', d: 'draw', a: 'away' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FORMAT = /^v2:([0-9a-f-]{36}):([0-9a-f-]{36}):([hda])$/;

/**
 * Encodes a pick as `v2:<user>:<match>:<h|d|a>`. Version 1 named the pool membership instead of
 * the user; those picks were dropped when picks moved to the user (#445). Every pick encodes to the same length,
 * so the size of the ciphertext can't give away which side was picked ("home" is shorter than
 * "away" would be, for example).
 */
export function encodePick({ userId, matchId, side }: PickPayload): Uint8Array {
  for (const id of [userId, matchId]) {
    if (!UUID.test(id)) throw new RangeError('Pick ids must be lower-case UUIDs.');
  }
  return new TextEncoder().encode(`v2:${userId}:${matchId}:${CODE[side]}`);
}

/** Reads a pick back. Throws on anything that isn't exactly what `encodePick` writes. */
export function decodePick(bytes: Uint8Array): PickPayload {
  const match = FORMAT.exec(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const [, userId = '', matchId = '', code = ''] = match ?? [];
  const side = SIDE[code];
  if (!match || side === undefined || !UUID.test(userId) || !UUID.test(matchId)) {
    throw new SealedPickError('The sealed pick is not in a format we wrote.');
  }
  return { userId, matchId, side };
}

/** A sealed pick is unreadable, tampered with, or belongs to someone else's row. */
export class SealedPickError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SealedPickError';
  }
}
