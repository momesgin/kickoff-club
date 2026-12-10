/** A drand network that timelock encryption can target. */
export interface DrandChain {
  /** The chain's hash, which also names it in every ciphertext. */
  readonly hash: string;
  /** The network's group public key, hex. Anyone holding the matching secret could unlock early. */
  readonly publicKey: string;
  /** Unix time of round 1, in seconds. */
  readonly genesisTime: number;
  /** Seconds between rounds. */
  readonly period: number;
  readonly schemeId: 'bls-unchained-g1-rfc9380';
}

/**
 * drand's "quicknet" mainnet: a new round every 3 seconds, run by the League of Entropy. Pinned
 * here rather than fetched, so a tampered network response can't swap in a key someone else holds.
 * Values from https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/info
 */
export const QUICKNET: DrandChain = {
  hash: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  publicKey:
    '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  genesisTime: 1692803367,
  period: 3,
  schemeId: 'bls-unchained-g1-rfc9380',
};

/** When a round is published. */
export function roundTime(chain: DrandChain, round: number): Date {
  if (!Number.isInteger(round) || round < 1) throw new RangeError('Rounds start at 1.');
  return new Date((chain.genesisTime + (round - 1) * chain.period) * 1000);
}

/**
 * The first round published at or after `at`: picks sealed to it unlock no earlier than the
 * deadline, and at most one period (3 seconds) after it.
 */
export function roundAt(chain: DrandChain, at: Date): number {
  const time = at.getTime();
  if (Number.isNaN(time)) throw new RangeError('Expected a valid date.');
  const sinceGenesis = time / 1000 - chain.genesisTime;
  return Math.max(1, Math.ceil(sinceGenesis / chain.period) + 1);
}

/** The latest round published at `at`: everything sealed to it, or to an earlier round, can open. */
export function latestRound(chain: DrandChain, at: Date): number {
  const time = at.getTime();
  if (Number.isNaN(time)) throw new RangeError('Expected a valid date.');
  return Math.floor((time / 1000 - chain.genesisTime) / chain.period) + 1;
}
