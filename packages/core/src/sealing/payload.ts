import { isPickableScore } from '../scoring/scoring.ts';

import type { Score, Tap } from '../scoring/types.ts';

/** One part of a pick, sealed on its own: the Home or Away tap, or the score. */
export type PickPart =
  { readonly part: 'tap'; readonly tap: Tap } | { readonly part: 'score'; readonly score: Score };

/**
 * What one sealed part of a pick says. The ids bind it to its row, so it can't be moved or
 * copied. A pick belongs to the player, not to a league, and counts in every league they are in
 * (#445).
 */
export type PickPayload = {
  readonly userId: string;
  readonly matchId: string;
} & PickPart;

const TAP_CODE: Readonly<Record<Tap, string>> = { home: 'h', away: 'a' };
const TAP: Readonly<Record<string, Tap>> = { h: 'home', a: 'away' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FORMAT = /^v3:([sg]):([0-9a-f-]{36}):([0-9a-f-]{36}):([ha]|\d{4})$/;

/**
 * Encodes one part of a pick: the tap as `v3:s:<user>:<match>:<h|a>`, the score as
 * `v3:g:<user>:<match>:<HH><AA>`. Goals always take two digits, so every tap encodes to one
 * length and every score to another, and the size of the ciphertext can't give away what was
 * picked. Version 2 sealed one side with a Draw; those picks were dropped with score picks (#467).
 */
export function encodePick(payload: PickPayload): Uint8Array {
  for (const id of [payload.userId, payload.matchId]) {
    if (!UUID.test(id)) throw new RangeError('Pick ids must be lower-case UUIDs.');
  }
  const head = `v3:${payload.part === 'tap' ? 's' : 'g'}:${payload.userId}:${payload.matchId}`;
  if (payload.part === 'tap') return new TextEncoder().encode(`${head}:${TAP_CODE[payload.tap]}`);
  if (!isPickableScore(payload.score)) throw new RangeError('The score is out of range.');
  const goals = [payload.score.home, payload.score.away]
    .map((n) => String(n).padStart(2, '0'))
    .join('');
  return new TextEncoder().encode(`${head}:${goals}`);
}

/** Reads a part back. Throws on anything that isn't exactly what `encodePick` writes. */
export function decodePick(bytes: Uint8Array): PickPayload {
  const match = FORMAT.exec(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const [, kind = '', userId = '', matchId = '', value = ''] = match ?? [];
  if (!match || !UUID.test(userId) || !UUID.test(matchId)) throw invalid();
  if (kind === 's') {
    const tap = TAP[value];
    if (tap === undefined) throw invalid();
    return { userId, matchId, part: 'tap', tap };
  }
  const score = { home: Number(value.slice(0, 2)), away: Number(value.slice(2)) };
  if (value.length !== 4 || !isPickableScore(score)) throw invalid();
  return { userId, matchId, part: 'score', score };
}

const invalid = () => new SealedPickError('The sealed pick is not in a format we wrote.');

/** A sealed pick is unreadable, tampered with, or belongs to someone else's row. */
export class SealedPickError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SealedPickError';
  }
}
