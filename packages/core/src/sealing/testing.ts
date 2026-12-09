import { createHash } from 'node:crypto';

import { bls12_381 as bls } from '@noble/curves/bls12-381';

import type { DrandChain } from './chain.ts';
import type { Beacon, BeaconSource } from './timelock.ts';

const sha256 = (bytes: Uint8Array) => new Uint8Array(createHash('sha256').update(bytes).digest());
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

/**
 * A pretend drand network for tests: same scheme as quicknet, but we hold the secret key, so we
 * can publish any round's signature. Real quicknet rounds can't be faked, which is the point.
 */
export const fakeDrand = (secretKey = new Uint8Array(32).fill(7)) => {
  const chain: DrandChain = {
    hash: 'f'.repeat(64),
    publicKey: hex(bls.shortSignatures.getPublicKey(secretKey).toBytes()),
    genesisTime: 1_700_000_000,
    period: 3,
    schemeId: 'bls-unchained-g1-rfc9380',
  };

  const sign = (round: number): Beacon => {
    const roundBytes = Buffer.alloc(8);
    roundBytes.writeBigUInt64BE(BigInt(round));
    // Hashes the message to G1 with quicknet's RFC 9380 domain tag, as drand does.
    const point = bls.shortSignatures.hash(sha256(roundBytes));
    const signature = bls.shortSignatures.sign(point, secretKey).toBytes();
    return { round, signature: hex(signature), randomness: hex(sha256(signature)) };
  };

  /** Publishes every round up to `latest`, like drand at a given moment. */
  const beaconsUpTo = (latest: number): BeaconSource => ({
    get: (round) =>
      round <= latest
        ? Promise.resolve(sign(round))
        : Promise.reject(new Error(`Round ${String(round)} is not published yet.`)),
  });

  return { chain, sign, beaconsUpTo };
};
