import { z } from 'zod';

import type { Beacon, BeaconSource } from '@kickoff/core';

export interface DrandHttpOptions {
  /** The chain's hash, which is part of every beacon URL. */
  readonly chainHash: string;
  /** drand's HTTP relays, tried in order. Any of them will do: beacons are signed by the network. */
  readonly relays?: readonly string[];
  readonly timeoutMs?: number;
  /** A seam for tests. */
  readonly fetch?: typeof fetch;
}

const hex = z.string().regex(/^[0-9a-f]+$/);
const beaconSchema = z.object({
  round: z.number().int().positive(),
  randomness: hex,
  signature: hex,
});

/**
 * Published drand rounds from drand's public HTTP relays. Nothing here is trusted: `tlock-js`
 * checks every beacon's signature against the pinned public key before it opens anything, so a
 * tampered or wrong answer fails to decrypt instead of revealing a wrong pick.
 *
 * Every pick of a round opens with the same beacon, so each round is fetched once per run.
 */
export const createDrandHttpBeacons = ({
  chainHash,
  relays = ['https://api.drand.sh', 'https://drand.cloudflare.com'],
  timeoutMs = 10_000,
  fetch: fetchImpl = fetch,
}: DrandHttpOptions): BeaconSource => {
  const cache = new Map<number, Promise<Beacon>>();

  const fetchBeacon = async (round: number): Promise<Beacon> => {
    const failures: string[] = [];
    for (const relay of relays) {
      try {
        const response = await fetchImpl(`${relay}/${chainHash}/public/${String(round)}`, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) {
          failures.push(`${relay}: HTTP ${String(response.status)}`);
          continue;
        }
        const beacon = beaconSchema.parse(await response.json());
        if (beacon.round !== round) {
          failures.push(`${relay}: answered round ${String(beacon.round)}`);
          continue;
        }
        return beacon;
      } catch (error) {
        failures.push(`${relay}: ${error instanceof Error ? error.name : 'error'}`);
      }
    }
    throw new Error(`No drand relay gave round ${String(round)} (${failures.join('; ')})`);
  };

  return {
    get(round) {
      let beacon = cache.get(round);
      if (beacon === undefined) {
        beacon = fetchBeacon(round);
        // Forget a failure, so the next pick (or run) tries again.
        beacon.catch(() => cache.delete(round));
        cache.set(round, beacon);
      }
      return beacon;
    },
  };
};
